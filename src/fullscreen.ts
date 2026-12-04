// Invoke from a button/key gesture. Denial or unsupported fullscreen leaves windowed play usable.
export async function toggleFullscreen(enterOnly=false){
  dispatchEvent(new Event('moon-fullscreen-changing'));
  try{
    if(document.fullscreenElement){if(!enterOnly)await document.exitFullscreen();}
    else await document.documentElement.requestFullscreen();
  }catch{/* Browser/embedded surface can decline fullscreen. */}
  finally{dispatchEvent(new Event('moon-fullscreen-changed'));}
}
