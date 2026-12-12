const neutral=()=>({x:0,z:0,jump:false,holdJump:false,tap:false,charged:false,guard:false,interact:false})
const axis=value=>Number.isFinite(value)?Math.max(-1,Math.min(1,value)):0
const ready=peer=>new Promise(resolve=>{
  if(peer.iceGatheringState==='complete'){resolve();return}
  const check=()=>{if(peer.iceGatheringState==='complete')done()}
  const timer=setTimeout(done,6500)
  function done(){clearTimeout(timer);peer.removeEventListener('icegatheringstatechange',check);resolve()}
  peer.addEventListener('icegatheringstatechange',check)
})
async function encode(peer){
  await ready(peer)
  if(!peer.localDescription?.sdp.includes('a=candidate:'))throw new Error('接続先を見つけられませんでした')
  return btoa(JSON.stringify(peer.localDescription))
}
function decode(code,type){
  const raw=code.trim()
  if(!raw||raw.length>45000)throw new Error('コードの長さを確認してね')
  const description=JSON.parse(atob(raw))
  if(description.type!==type||typeof description.sdp!=='string'||!description.sdp.startsWith('v=0')){
    throw new Error('コードが違うようです')
  }
  return description
}

export function createLink(mode,changed){
  const peer=new RTCPeerConnection({iceServers:[{urls:'stun:stun.l.google.com:19302'}]})
  let channel, closed=false, latest=0, held=neutral(), events=neutral()
  const close=()=>{
    if(closed)return
    closed=true;channel?.close();peer.close();held=neutral();events=neutral()
  }
  const isOpen=()=>!closed&&channel?.readyState==='open'
  const send=data=>{
    if(isOpen()&&channel.bufferedAmount<32000)channel.send(JSON.stringify(data))
  }
  function bind(dataChannel){
    channel=dataChannel
    channel.onopen=()=>changed('connected')
    channel.onclose=()=>changed('closed')
    channel.onerror=()=>changed('closed')
    channel.onmessage=event=>{
      if(typeof event.data!=='string'||event.data.length>600)return
      try{
        const input=JSON.parse(event.data)
        if(mode==='guest'){
          if(['わざ','しらべる','たすける','まってね','なぞを とく'].includes(input.action))changed('action',input.action)
          return
        }
        if(input.kind!=='control')return
        latest=Date.now()
        held={...neutral(),x:axis(input.x),z:axis(input.z),holdJump:input.glide===true,guard:input.guard===true}
        events.jump ||= input.action==='jump'
        events.tap ||= input.action==='tap'||input.action==='charged'
        events.interact ||= input.action==='interact'
        events.charged ||= input.action==='charged'
      }catch{}
    }
  }
  if(mode==='host')bind(peer.createDataChannel('popo-control'))
  else peer.ondatachannel=event=>bind(event.channel)
  peer.onconnectionstatechange=()=>{
    if(['failed','closed','disconnected'].includes(peer.connectionState))changed('closed')
  }
  return {
    close,isOpen,send,
    input(){
      if(!isOpen()||Date.now()-latest>350){events=neutral();return neutral()}
      const input={...held,jump:events.jump,tap:events.tap,interact:events.interact,charged:events.charged}
      events=neutral()
      return input
    },
    async invite(){
      await peer.setLocalDescription(await peer.createOffer())
      return encode(peer)
    },
    async accept(code){
      await peer.setRemoteDescription(decode(code,'offer'))
      await peer.setLocalDescription(await peer.createAnswer())
      return encode(peer)
    },
    async complete(code){await peer.setRemoteDescription(decode(code,'answer'))}
  }
}
