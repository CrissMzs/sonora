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
    let generation:Int; let position:Double; let duration:Double; let paused:Bool; let ended:Bool; let seeking:Bool; let ready:Int; let error:Int; let rate:Double; let entry:String?; let sequence:Int; let waiting:Bool; let interrupted:Bool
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
    private var interrupted = false
    private var seekRevision = 0
    private var sequence = 0
    private var retryWork: DispatchWorkItem?
    private var bufferObserver: NSKeyValueObservation?
    private var lastKick: TimeInterval = 0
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
        playerObserver = player.observe(\.timeControlStatus, options:[.new]) {[weak self] _,_ in DispatchQueue.main.async {self?.publish();self?.signal();self?.scheduleResume()} }
        observers.append(NotificationCenter.default.addObserver(forName:.AVPlayerItemPlaybackStalled,object:nil,queue:.main) {[weak self] n in
            guard let self=self,(n.object as? AVPlayerItem) === self.player.currentItem else{return}
            self.scheduleResume();self.signal()
        })
        let center = NotificationCenter.default
        observers.append(center.addObserver(forName: .AVPlayerItemDidPlayToEndTime, object: nil, queue: .main) {[weak self] n in
            guard let self = self else { return }
            if self.promoteNext() { self.publish(); self.signal(); return }
            guard (n.object as? AVPlayerItem) === self.player.currentItem, self.nextItem == nil else { return }
            self.ended = true; self.intended = false; self.cancelResume(); self.publish(); self.signal()
        })
        observers.append(center.addObserver(forName: AVAudioSession.interruptionNotification, object: nil, queue: .main) {[weak self] n in
            guard let self = self, let raw = n.userInfo?[AVAudioSessionInterruptionTypeKey] as? UInt, let type = AVAudioSession.InterruptionType(rawValue: raw) else { return }
            if type == .began { self.interrupted=true;self.cancelResume();self.player.pause();self.publish() }
            else {
                self.interrupted=false
                if self.intended,let value=n.userInfo?[AVAudioSessionInterruptionOptionKey] as? UInt,AVAudioSession.InterruptionOptions(rawValue:value).contains(.shouldResume){try? self.play()}
                else if self.intended {self.pause();self.transport()}
            }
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
        sequence += 1
        return Snapshot(generation:generation,position:seconds(player.currentTime()),duration:item.map{seconds($0.duration)} ?? 0,paused:!intended,ended:ended,seeking:seeking,ready:ready ? (player.timeControlStatus == .waitingToPlayAtSpecifiedRate ? 2 : 4) : 0,error:item?.status == .failed ? 2 : 0,rate:player.timeControlStatus == .playing ? Double(player.rate) : 0,entry:activeEntry,sequence:sequence,waiting:intended && !ended && player.timeControlStatus != .playing,interrupted:interrupted)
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
        cancelResume();seekRevision += 1;bufferObserver=nil;itemObserver=nil;player.pause(); cancelNext(); player.removeAllItems(); activeEntry=nil; intended=false; ended=false; seeking=false
        try? writer?.close(); writer=nil
        if let url=file {try? FileManager.default.removeItem(at:url)}; file=nil
        publish()
    }
    private func cancelResume(){retryWork?.cancel();retryWork=nil}
    private func startIfWanted(){
        guard intended,!interrupted,!ended,!seeking,player.currentItem != nil,player.currentItem?.status != .failed else{return}
        // AVPlayer.play() waits for enough media to arrive instead of forcing a premature
        // immediate start. A paused result after a seek is not a transport command.
        player.play()
        if wantedRate != 1 {player.rate=wantedRate}
    }
    private func scheduleResume(){
        guard intended,!interrupted,!ended,!seeking,player.currentItem != nil,player.currentItem?.status != .failed,player.timeControlStatus == .paused,retryWork == nil else{return}
        let id=generation,revision=seekRevision
        let work=DispatchWorkItem {[weak self] in
            guard let self=self else{return};self.retryWork=nil
            guard self.generation==id,self.seekRevision==revision,self.intended,!self.interrupted,!self.ended,!self.seeking,self.player.timeControlStatus == .paused else{return}
            self.lastKick=ProcessInfo.processInfo.systemUptime;self.startIfWanted();self.publish();self.signal()
            self.scheduleResume()
        }
        retryWork=work
        DispatchQueue.main.asyncAfter(deadline:.now()+max(0.8,2.0-(ProcessInfo.processInfo.systemUptime-lastKick)),execute:work)
    }
    private func play() throws {
        guard player.currentItem != nil else {throw AudioFailure.source}
        intended=true
        if interrupted {publish();return}
        let session=AVAudioSession.sharedInstance()
        try session.setCategory(.playback, mode:.default)
        try session.setActive(true)
        if ended {seek(0)} else {startIfWanted()}
        scheduleResume();publish()
    }
    private func pause() { intended=false;cancelResume();player.pause();publish() }
    private func seek(_ value:Double) {
        guard let item=player.currentItem, value.isFinite else{return}
        cancelResume();seekRevision += 1;let revision=seekRevision,id=generation
        seeking=true;ended=false
        // Cancel superseded scrubs, then wait for the newest target. Streaming
        // can use the nearest audio frame rather than blocking on impossible precision.
        item.cancelPendingSeeks()
        let tolerance=file == nil ? CMTime(seconds:0.08,preferredTimescale:600) : .zero
        player.seek(to:CMTime(seconds:max(0,value),preferredTimescale:600),toleranceBefore:tolerance,toleranceAfter:tolerance){[weak self,weak item] _ in
            DispatchQueue.main.async {
                guard let self=self,self.generation==id,self.seekRevision==revision,item === self.player.currentItem else{return}
                self.seeking=false
                // If the seek paused transport because the new range was not downloaded,
                // re-arm play without touching the user's intent. Explicit Pause wins.
                if self.intended {self.startIfWanted();self.scheduleResume()}
                self.publish();self.signal()
            }
        }
    }
    private func load(_ url:URL) {
        let item=AVPlayerItem(url:url)
        player.removeAllItems(); player.insert(item,after:nil); player.actionAtItemEnd = .pause; player.volume=volume; ended=false
        observeItem(item)
        publish()
    }
    private func observeItem(_ item:AVPlayerItem) {
        itemObserver=item.observe(\.status,options:[.new]) {[weak self, weak item] _,_ in DispatchQueue.main.async { guard let self=self,item === self.player.currentItem else{return};self.publish();self.signal();self.scheduleResume() }}
        bufferObserver=item.observe(\.isPlaybackLikelyToKeepUp,options:[.new]) {[weak self,weak item] _,_ in DispatchQueue.main.async {guard let self=self,item === self.player.currentItem else{return};self.scheduleResume();self.signal()}}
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
        ended=false;seeking=false;seekRevision += 1;cancelResume();player.actionAtItemEnd = .pause
        observeItem(item);scheduleResume()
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
                    case "rate": self.wantedRate=Float(max(0.25,min(4,args.value ?? 1)));if self.intended && !self.seeking && !self.interrupted {self.startIfWanted()}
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
