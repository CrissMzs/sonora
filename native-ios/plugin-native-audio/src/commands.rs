use tauri::{AppHandle, command, Runtime};
use crate::{NativeAudioExt, Result};
#[command]
pub(crate) async fn execute<R: Runtime>(app: AppHandle<R>, payload: serde_json::Value) -> Result<serde_json::Value> {
    app.native_audio().execute(payload)
}
