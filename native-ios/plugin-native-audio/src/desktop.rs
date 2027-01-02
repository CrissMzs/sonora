use serde::de::DeserializeOwned;
use tauri::{plugin::PluginApi, AppHandle, Runtime};

use crate::models::*;

pub fn init<R: Runtime, C: DeserializeOwned>(
  app: &AppHandle<R>,
  _api: PluginApi<R, C>,
) -> crate::Result<NativeAudio<R>> {
  Ok(NativeAudio(app.clone()))
}

/// Access to the native-audio APIs.
pub struct NativeAudio<R: Runtime>(AppHandle<R>);

impl<R: Runtime> NativeAudio<R> {
  pub fn execute(&self, _payload: serde_json::Value) -> crate::Result<serde_json::Value> {
    Ok(serde_json::json!({"unsupported":true}))
  }
}
