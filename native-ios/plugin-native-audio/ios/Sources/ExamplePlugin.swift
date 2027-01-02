import AVFoundation
import MediaPlayer
import SwiftRs
import Tauri
import UIKit
import WebKit

private struct Args: Decodable {
    let op: String
    let generation: Int
    var url: String?
    var extensionHint: String?
    var bytes: String?
    var value: Double?
    var title: String?
    var artist: String?
    var album: String?
    var artwork: String?
    var entry: String?
}
private struct Snapshot: Encodable {
    let generation:Int; let position:Double; let duration:Double; let paused:Bool; let ended:Bool; let seeking:Bool; let ready:Int; let error:Int; let rate:Double; let entry:String?
}
private enum AudioFailure: Error { case source, stale, data }
final class NoiseAudioPlugin: Plugin {
    private let player = AVQueuePlayer()
    private var generation = 0
    private var intended = false
    private var ended = false
    private var seeking = false
    private var title = "", artist = "", album = ""
    private var art: UIImage?
    private var file: URL?
    private var writer: FileHandle?
    private var observers: [NSObjectProtocol] = []
    private var commands: [(MPRemoteCommand, Any)] = []
    private var volume: Float = 1
    private var wantedRate: Float = 1
    private var itemObserver: NSKeyValueObservation?
    private var playerObserver: NSKeyValueObservation?
    private var interruptionWasPlaying = false
    private var currentObserver: NSKeyValueObservation?
    private var nextObserver: NSKeyValueObservation?
    private var nextItem: AVPlayerItem?
    private var nextFile: URL?
    private var nextWriter: FileHandle?
    private var nextEntry: String?
    private var activeEntry: String?
    private var nextTitle = "", nextArtist = "", nextAlbum = ""


    override init() {
        super.init()
        player.automaticallyWaitsToMinimizeStalling = true
        player.actionAtItemEnd = .pause
        currentObserver = player.observe(\.currentItem, options:[.new]) {[weak self] _,_ in
            DispatchQueue.main.async { guard let self=self else{return}; if self.promoteNext() { self.publish(); self.signal() } }
        }
        playerObserver = player.observe(\.timeControlStatus, options:[.new]) {[weak self] _,_ in DispatchQueue.main.async {self?.publish();self?.signal()} }
        let center = NotificationCenter.default
        observers.append(center.addObserver(forName: .AVPlayerItemDidPlayToEndTime, object: nil, queue: .main) {[weak self] n in
            guard let self = self else { return }
            if self.promoteNext() { self.publish(); self.signal(); return }
            guard (n.object as? AVPlayerItem) === self.player.currentItem, self.nextItem == nil else { return }
            self.ended = true; self.intended = false; self.publish(); self.signal()
        })
        observers.append(center.addObserver(forName: AVAudioSession.interruptionNotification, object: nil, queue: .main) {[weak self] n in
            guard let self = self, let raw = n.userInfo?[AVAudioSessionInterruptionTypeKey] as? UInt, let type = AVAudioSession.InterruptionType(rawValue: raw) else { return }
            if type == .began { self.interruptionWasPlaying = self.intended; self.pause(); self.transport() }
            else if self.interruptionWasPlaying, let value = n.userInfo?[AVAudioSessionInterruptionOptionKey] as? UInt, AVAudioSession.InterruptionOptions(rawValue: value).contains(.shouldResume) { try? self.play(); self.transport() }
            self.signal()
        })
        observers.append(center.addObserver(forName: AVAudioSession.routeChangeNotification, object: nil, queue: .main) {[weak self] n in
            if let raw = n.userInfo?[AVAudioSessionRouteChangeReasonKey] as? UInt, raw == AVAudioSession.RouteChangeReason.oldDeviceUnavailable.rawValue { self?.pause(); self?.transport() }
        })
        let c = MPRemoteCommandCenter.shared()
        func bind(_ cmd: MPRemoteCommand, _ action: @escaping (MPRemoteCommandEvent)->Void) {
            cmd.isEnabled = true
            let token = cmd.addTarget { [weak self] event in guard self?.player.currentItem != nil else { return .noActionableNowPlayingItem }; DispatchQueue.main.async { action(event) }; return .success }
            commands.append((cmd, token))
        }
        bind(c.playCommand) {[weak self] _ in try? self?.play(); self?.transport() }
        bind(c.pauseCommand) {[weak self] _ in self?.pause(); self?.transport() }
        bind(c.togglePlayPauseCommand) {[weak self] _ in guard let self=self else{return}; if self.intended {self.pause()} else {try? self.play()}; self.transport() }
        bind(c.changePlaybackPositionCommand) {[weak self] e in if let e=e as? MPChangePlaybackPositionCommandEvent {self?.seek(e.positionTime)} }
        bind(c.nextTrackCommand) {[weak self] _ in self?.remote("next") }
        bind(c.previousTrackCommand) {[weak self] _ in self?.remote("prev") }
        c.skipForwardCommand.isEnabled = false; c.skipBackwardCommand.isEnabled = false
    }
    deinit {
        for token in observers { NotificationCenter.default.removeObserver(token) }
        for (cmd, token) in commands { cmd.removeTarget(token) }
        try? writer?.close(); try? nextWriter?.close()
        if let url=nextFile {try? FileManager.default.removeItem(at:url)}
        if let url=file {try? FileManager.default.removeItem(at:url)}
    }
    private func remote(_ action:String) { trigger("remote", data:["generation":generation,"action":action]) }
    private func transport() { trigger("transport", data:["generation":generation,"paused":!intended]); signal() }
    private func signal() { try? trigger("state", data:snapshot()) }
    private func seconds(_ time:CMTime)->Double { let n=time.seconds; return n.isFinite && n >= 0 ? n : 0 }
    private func snapshot()->Snapshot {
        _ = promoteNext()
        let item=player.currentItem
        let ready=item?.status == .readyToPlay
        return Snapshot(generation:generation,position:seconds(player.currentTime()),duration:item.map{seconds($0.duration)} ?? 0,paused:!intended,ended:ended,seeking:seeking,ready:ready ? 4 : 0,error:item?.status == .failed ? 2 : 0,rate:player.timeControlStatus == .playing ? Double(player.rate) : 0,entry:activeEntry)
    }
    private func publish() {
        _ = promoteNext()
        guard player.currentItem != nil else { MPNowPlayingInfoCenter.default().nowPlayingInfo=nil; return }
        var info:[String:Any]=[MPMediaItemPropertyTitle:title,MPMediaItemPropertyArtist:artist,MPMediaItemPropertyAlbumTitle:album,MPNowPlayingInfoPropertyElapsedPlaybackTime:seconds(player.currentTime()),MPNowPlayingInfoPropertyPlaybackRate:intended ? Double(player.rate) : 0,MPNowPlayingInfoPropertyDefaultPlaybackRate:1]
        if let item=player.currentItem { let duration=seconds(item.duration); if duration>0 {info[MPMediaItemPropertyPlaybackDuration]=duration} }
        if let image=art {info[MPMediaItemPropertyArtwork]=MPMediaItemArtwork(boundsSize:image.size){_ in image}}
        MPNowPlayingInfoCenter.default().nowPlayingInfo=info
    }
    private func clear() {
        itemObserver=nil; player.pause(); cancelNext(); player.removeAllItems(); activeEntry=nil; intended=false; ended=false; seeking=false
        try? writer?.close(); writer=nil
        if let url=file {try? FileManager.default.removeItem(at:url)}; file=nil
        publish()
    }
    private func play() throws {
        guard player.currentItem != nil else {throw AudioFailure.source}
        let session=AVAudioSession.sharedInstance()
        try session.setCategory(.playback, mode:.default)
        try session.setActive(true)
        if ended {player.seek(to:.zero); ended=false}
        intended=true; player.playImmediately(atRate:wantedRate); publish()
    }
    private func pause() { intended=false; player.pause(); publish() }
    private func seek(_ value:Double) {
        guard player.currentItem != nil, value.isFinite else {return}
        let id=generation
        seeking=true; ended=false
        player.seek(to:CMTime(seconds:max(0,value),preferredTimescale:600),toleranceBefore:.zero,toleranceAfter:.zero){[weak self] _ in
            DispatchQueue.main.async {guard let self=self,self.generation==id else{return};self.seeking=false;self.publish();self.signal()}
        }
    }
    private func load(_ url:URL) {
        let item=AVPlayerItem(url:url)
        player.removeAllItems(); player.insert(item,after:nil); player.actionAtItemEnd = .pause; player.volume=volume; ended=false
        observeItem(item)
        publish()
    }
    private func observeItem(_ item:AVPlayerItem) {
        itemObserver=item.observe(\.status,options:[.new]) {[weak self, weak item] _,_ in DispatchQueue.main.async { guard let self=self,item === self.player.currentItem else{return};self.publish();self.signal() }}
    }
    private func cancelNext(_ token:String? = nil) {
        guard token == nil || token == nextEntry else { return }
        // A transition already made by AVQueuePlayer belongs to the current track.
        if promoteNext() { return }
        nextObserver=nil
        if let item=nextItem {player.remove(item)}
        nextItem=nil; player.actionAtItemEnd = .pause
        try? nextWriter?.close(); nextWriter=nil
        if let url=nextFile {try? FileManager.default.removeItem(at:url)}; nextFile=nil
        nextEntry=nil
    }
    private func stageNext(_ args:Args) throws {
        guard let token=args.entry, !token.isEmpty, player.currentItem != nil, !ended else {throw AudioFailure.source}
        cancelNext(); nextEntry=token; nextTitle=args.title ?? ""; nextArtist=args.artist ?? ""; nextAlbum=args.album ?? ""
    }
    private func insertNext(_ url:URL) throws {
        guard let current=player.currentItem, nextEntry != nil, !ended else {throw AudioFailure.source}
        let item=AVPlayerItem(url:url)
        guard player.canInsert(item,after:current) else {throw AudioFailure.source}
        nextItem=item; player.insert(item,after:current); player.actionAtItemEnd = .advance
        nextObserver=item.observe(\.status,options:[.new]) {[weak self,weak item] _,_ in
            DispatchQueue.main.async {
                guard let self=self, let item=item, self.nextItem === item else{return}
                if item.status == .failed { self.cancelNext(); self.signal() }
            }
        }
    }
    @discardableResult private func promoteNext()->Bool {
        guard let item=nextItem, player.currentItem === item else {return false}
        nextObserver=nil; nextItem=nil
        if let url=file {try? FileManager.default.removeItem(at:url)}
        file=nextFile; nextFile=nil; nextWriter=nil
        activeEntry=nextEntry; nextEntry=nil
        title=nextTitle;artist=nextArtist;album=nextAlbum;art=nil
        ended=false;seeking=false;player.actionAtItemEnd = .pause
        observeItem(item)
        return true
    }
    @objc public func execute(_ invoke:Invoke) throws {
        let args=try invoke.parseArgs(Args.self)
        DispatchQueue.main.async {
            do {
                if args.op == "reset" {
                    guard args.generation >= self.generation else {throw AudioFailure.stale}
                    self.clear();self.generation=args.generation;self.art=nil;self.title="";self.artist="";self.album=""
                } else {
                    guard args.generation == self.generation else {throw AudioFailure.stale}
                    switch args.op {
                    case "load":
                        guard let raw=args.url,let url=URL(string:raw),url.scheme=="https",url.user==nil,url.password==nil else {throw AudioFailure.source}
                        self.load(url)
                    case "begin":
                        let ext=args.extensionHint ?? "mp3"
                        guard ["mp3","m4a","aac","wav","flac","ogg","mp4","aif","aiff","caf"].contains(ext) else {throw AudioFailure.source}
                        let url=FileManager.default.temporaryDirectory.appendingPathComponent("noise-"+UUID().uuidString).appendingPathExtension(ext)
                        guard FileManager.default.createFile(atPath:url.path,contents:nil) else {throw AudioFailure.data}
                        self.file=url;self.writer=try FileHandle(forWritingTo:url)
                    case "chunk":
                        guard let data=args.bytes.flatMap({Data(base64Encoded:$0)}),data.count<=524288,let writer=self.writer else {throw AudioFailure.data}
                        try writer.write(contentsOf:data)
                    case "finish":
                        guard let url=self.file else {throw AudioFailure.source}
                        try self.writer?.close();self.writer=nil;self.load(url)
                    case "queueLoad":
                        try self.stageNext(args)
                        guard let raw=args.url,let url=URL(string:raw),url.scheme=="https",url.user==nil,url.password==nil else {throw AudioFailure.source}
                        try self.insertNext(url)
                    case "queueBegin":
                        try self.stageNext(args)
                        let ext=args.extensionHint ?? "mp3"
                        guard ["mp3","m4a","aac","wav","flac","ogg","mp4","aif","aiff","caf"].contains(ext) else {throw AudioFailure.source}
                        let url=FileManager.default.temporaryDirectory.appendingPathComponent("noise-next-"+UUID().uuidString).appendingPathExtension(ext)
                        guard FileManager.default.createFile(atPath:url.path,contents:nil) else {throw AudioFailure.data}
                        self.nextFile=url;self.nextWriter=try FileHandle(forWritingTo:url)
                    case "queueChunk":
                        guard args.entry == self.nextEntry, let data=args.bytes.flatMap({Data(base64Encoded:$0)}),data.count<=524288,let writer=self.nextWriter else {throw AudioFailure.stale}
                        try writer.write(contentsOf:data)
                    case "queueFinish":
                        guard args.entry == self.nextEntry,let url=self.nextFile else {throw AudioFailure.stale}
                        try self.nextWriter?.close();self.nextWriter=nil;try self.insertNext(url)
                    case "queueCancel": self.cancelNext(args.entry)
                    case "play": try self.play()
                    case "pause": self.pause()
                    case "webAudio":
                        self.pause(); let session=AVAudioSession.sharedInstance(); try session.setCategory(.playback, mode:.default); try session.setActive(true)
                    case "seek": self.seek(args.value ?? 0)
                    case "volume": self.volume=Float(max(0,min(1,args.value ?? 1)));self.player.volume=self.volume
                    case "rate": self.wantedRate=Float(max(0.25,min(4,args.value ?? 1)));if self.intended {self.player.rate=self.wantedRate}
                    case "metadata":
                        self.title=args.title ?? "";self.artist=args.artist ?? "";self.album=args.album ?? ""
                        if let raw=args.artwork,let comma=raw.firstIndex(of:","),let data=Data(base64Encoded:String(raw[raw.index(after:comma)...])),data.count<=1048576 {self.art=UIImage(data:data)} else {self.art=nil}
                    case "snapshot": break
                    default: throw AudioFailure.source
                    }
                    if args.op != "snapshot" && args.op != "queueChunk" { self.publish() }
                }
                invoke.resolve(self.snapshot())
            } catch {invoke.reject("Audio nativo: "+String(describing:error))}
        }
    }
}
@_cdecl("init_plugin_native_audio")
public func initPlugin() -> Plugin { NoiseAudioPlugin() }
