export const CHAT_WIDGET_CONTENT_SECURITY_POLICY = [
  "default-src 'none'",
  "script-src 'unsafe-inline'",
  "style-src 'unsafe-inline'",
  "img-src data: blob:",
  "font-src data:",
  "base-uri 'none'",
  "form-action 'none'",
].join("; ");

// WebRTC ignores the policy. This is a deterrent, not a boundary: a blank child frame has its own.
const DROP_WEBRTC = "delete window.RTCPeerConnection;delete window.webkitRTCPeerConnection;";

// Runs before any widget markup and hands the host a port at once, so a document the frame
// navigates to can only ever send a second `ready`. The port dies with this document, and its
// trusted pagehide closes it, so the host never sends a snapshot to a page it did not build.
// `measure` keeps the native frame callback: a hidden widget's timers are held, its height is not.
const BOOTSTRAP = `(function(){
var snapshot=null,visible=null,snapshotListeners=[],visibilityListeners=[],scheduled=false,lastHeight=-1;
var channel=new MessageChannel(),port=channel.port1;
var frame=window.requestAnimationFrame,cancelFrame=window.cancelAnimationFrame;
var startTimeout=window.setTimeout,stopTimeout=window.clearTimeout;
var timers=new Map(),nextTimer=1;
function arm(id,timer){
  timer.native=timer.frame
    ?frame.call(window,function(time){timers.delete(id);timer.callback.call(window,time);})
    :startTimeout.call(window,function(){
      if(timer.repeat){timer.due=Math.max(Date.now(),timer.due+timer.delay);arm(id,timer);}
      else timers.delete(id);
      timer.callback.apply(window,timer.args);
    },Math.max(0,timer.due-Date.now()));
}
function disarm(timer){(timer.frame?cancelFrame:stopTimeout).call(window,timer.native);}
function addTimer(timer){
  if(typeof timer.callback!=="function")return 0;
  var id=nextTimer++;
  timers.set(id,timer);
  if(visible!==false)arm(id,timer);
  return id;
}
function timed(repeat){
  return function(callback,delay){
    var wait=Math.max(repeat?1:0,Number(delay)||0);
    return addTimer({callback:callback,args:[].slice.call(arguments,2),delay:wait,due:Date.now()+wait,repeat:repeat});
  };
}
function clear(id){
  var timer=timers.get(id);
  if(timer){timers.delete(id);disarm(timer);}
}
window.setTimeout=timed(false);
window.setInterval=timed(true);
window.requestAnimationFrame=function(callback){return addTimer({callback:callback,frame:true});};
window.clearTimeout=window.clearInterval=window.cancelAnimationFrame=clear;
function setVisible(next){
  if(visible===next)return;
  var resumed=visible===false;
  visible=next;
  document.documentElement.toggleAttribute("data-t3-widget-hidden",!next);
  if(!next)timers.forEach(disarm);
  else if(resumed)Array.from(timers).forEach(function(entry){arm(entry[0],entry[1]);});
  emit(visibilityListeners,next);
}
function add(list,callback,current){
  if(typeof callback!=="function")return function(){};
  list.push(callback);
  if(current!==null)callback(current);
  return function(){var index=list.indexOf(callback);if(index>=0)list.splice(index,1);};
}
function emit(list,value){
  list.slice().forEach(function(callback){try{callback(value);}catch(error){console.error(error);}});
}
Object.defineProperty(window,"t3widget",{value:Object.freeze({
  get snapshot(){return snapshot;},
  onSnapshot:function(callback){return add(snapshotListeners,callback,snapshot);},
  onVisibility:function(callback){return add(visibilityListeners,callback,visible);}
})});
port.onmessage=function(event){
  var message=event.data;
  if(!message)return;
  if(message.type==="t3-widget:snapshot"){snapshot=message.snapshot;emit(snapshotListeners,snapshot);}
  else if(message.type==="t3-widget:visibility")setVisible(message.visible===true);
};
window.addEventListener("pagehide",function(event){
  if(!event.isTrusted)return;
  port.postMessage({type:"t3-widget:closed"});
  port.close();
},true);
window.parent.postMessage({type:"t3-widget:ready"},"*",[channel.port2]);
function measure(){
  scheduled=false;
  var root=document.documentElement,box=root.getBoundingClientRect().height;
  var height=Math.ceil(root.scrollHeight>root.clientHeight?Math.max(root.scrollHeight,box):box);
  if(height===lastHeight)return;
  lastHeight=height;
  window.parent.postMessage({type:"t3-widget:resize",height:height},"*");
}
function schedule(){
  if(scheduled)return;
  scheduled=true;
  frame.call(window,measure);
}
window.addEventListener("load",function(){
  if(window.ResizeObserver){
    var observer=new ResizeObserver(schedule);
    observer.observe(document.documentElement);
    if(document.body)observer.observe(document.body);
  }
  measure();
},{once:true});
})();`;

const POLICY = `<!doctype html><meta http-equiv="Content-Security-Policy" content="${CHAT_WIDGET_CONTENT_SECURITY_POLICY}">`;

const HEAD = `${POLICY}<style>html,body{margin:0;background:transparent}html[data-t3-widget-hidden] *,html[data-t3-widget-hidden] ::before,html[data-t3-widget-hidden] ::after{animation-play-state:paused!important}</style><script>${DROP_WEBRTC}${BOOTSTRAP}</script>`;

// A document's own policy cannot stop it navigating, and a navigation's URL can carry the snapshot
// out. The policy of the document that embeds it can, so the widget sits one frame further in.
const SHELL_HEAD = `${POLICY}<style>html,body{margin:0;height:100%;overflow:hidden;background:transparent}iframe{display:block;width:100%;height:100%;border:0}</style><script>
window.addEventListener("message",function(event){
  if(event.source===window.frames[0])window.parent.postMessage(event.data,"*",Array.from(event.ports));
});</script>`;

const escapeAttribute = (value: string) => value.replace(/&/g, "&amp;").replace(/"/g, "&quot;");

/**
 * The page inside a custom widget's inner frame. The policy comes first so the widget's own
 * markup, including any `<head>` or CSP meta of its own, can only tighten it: the parser ignores a
 * later doctype and `<head>` and merges a later `<html>` tag into the root it already made.
 */
export function buildChatWidgetInnerDocument(html: string): string {
  const doctype = /^\uFEFF?\s*(?:<!doctype[^>]*>)?/i.exec(html)?.[0] ?? "";
  return `${HEAD}${html.slice(doctype.length)}`;
}

/** The srcdoc of a custom widget's sandboxed frame: a shell that blocks the widget's navigations. */
export function buildChatWidgetDocument(html: string): string {
  return `${SHELL_HEAD}<iframe sandbox="allow-scripts" srcdoc="${escapeAttribute(buildChatWidgetInnerDocument(html))}"></iframe>`;
}
