use serde::de::DeserializeOwned;
use tauri::{
  plugin::{PluginApi, PluginHandle},
  AppHandle, Runtime,
};

use crate::models::*;

#[cfg(target_os = "ios")]
tauri::ios_plugin_binding!(init_plugin_native_audio);

// initializes the Kotlin or Swift plugin classes
pub fn init<R: Runtime, C: DeserializeOwned>(
  _app: &AppHandle<R>,
  api: PluginApi<R, C>,
) -> crate::Result<NativeAudio<R>> {
  #[cfg(target_os = "android")]
  let handle = api.register_android_plugin("", "ExamplePlugin")?;
  #[cfg(target_os = "ios")]
  let handle = api.register_ios_plugin(init_plugin_native_audio)?;
  Ok(NativeAudio(handle))
}

/// Access to the native-audio APIs.
pub struct NativeAudio<R: Runtime>(PluginHandle<R>);

impl<R: Runtime> NativeAudio<R> {
  pub fn execute(&self, payload: serde_json::Value) -> crate::Result<serde_json::Value> {
    self.0.run_mobile_plugin("execute", payload).map_err(Into::into)
  }
}
