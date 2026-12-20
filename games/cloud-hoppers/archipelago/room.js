// PeerServer discovers the room. Controller input travels on WebRTC data channels.
const roomPattern=/^popo-[a-f0-9]{32}$/
const signalOptions={host:'0.peerjs.com',port:443,secure:true,key:'peerjs',path:'/'}
const idle=()=>({x:0,z:0,holdJump:false,jump:false,tap:false})
const axis=value=>Number.isFinite(value)?Math.max(-1,Math.min(1,value)):0
const protocol=7
let library

function loadPeer(){
  library??=new Promise((resolve,reject)=>{
    const script=document.createElement('script')
    script.src=new URL('./vendor/peerjs-1.5.5.js',import.meta.url)
    script.onload=()=>window.Peer?resolve(window.Peer):reject(new Error('peerjs'))
    script.onerror=()=>reject(new Error('peerjs'))
    document.head.append(script)
  }).catch(error=>{library=null;throw error})
  return library
}

function openPeer(Peer,id){
  const peer=new Peer(id,signalOptions)
  return new Promise((resolve,reject)=>{
    const timer=setTimeout(()=>fail(new Error('timeout')),12000)
    function finish(){
      clearTimeout(timer);peer.off('open',open);peer.off('error',fail)
    }
    function open(){finish();resolve(peer)}
    function fail(error){finish();peer.destroy();reject(error)}
    peer.once('open',open)
    peer.once('error',fail)
  })
}

export async function hostRoom(change){
  const Peer=await loadPeer()
  const room='popo-'+Array.from(crypto.getRandomValues(new Uint8Array(16)),byte=>byte.toString(16).padStart(2,'0')).join('')
  const peer=await openPeer(Peer,room)
  const players=new Map()
  const pending=new Set()
  let closed=false
  const seats=()=>[...players.keys()].sort((a,b)=>a-b)
  const notify=()=>change(seats(),peer.disconnected)
  peer.on('error',()=>{if(!closed)notify()})
  peer.on('disconnected',()=>{
    if(closed)return
    notify()
    try{peer.reconnect()}catch{}
  })
  peer.on('open',notify)
  peer.on('connection',channel=>{
    if(closed||channel.metadata?.protocol!==protocol||pending.size>=4){
      channel.close();return
    }
    let seat
    let entry
    pending.add(channel)
    const timeout=setTimeout(()=>{drop();channel.close()},8500)
    function drop(){
      clearTimeout(timeout);pending.delete(channel)
      if(seat&&players.get(seat)===entry){players.delete(seat);notify()}
    }
    channel.on('close',drop)
    channel.on('error',()=>{drop();channel.close()})
    channel.on('open',()=>{
      clearTimeout(timeout);pending.delete(channel)
      if(closed){channel.close();return}
      seat=[1,2,3].find(index=>!players.has(index))
      if(seat===undefined){
        channel.send({type:'full'})
        setTimeout(()=>channel.close(),250)
        return
      }
      entry={channel,held:idle(),latest:performance.now()}
      players.set(seat,entry)
      channel.send({type:'seat',seat})
      notify()
    })
    channel.on('data',message=>{
      if(!entry||!message||typeof message!=='object'||message.type!=='input')return
      entry.latest=performance.now()
      const input=entry.held
      input.x=axis(message.x);input.z=axis(message.z)
      input.holdJump=message.holdJump===true
      input.jump ||= message.jump===true
      input.tap ||= message.tap===true
      // Ver.59: エアライド（ハンドル・チャージ・こうげき）とすごろく（選択）の入力
      const air=message.air
      if(air&&typeof air==='object'){
        entry.air={steer:axis(air.steer),charging:air.charging===true,
          attack:(entry.air?.attack===true)||air.attack===true}
      }
      const mk=message.mk
      if(mk&&typeof mk==='object'&&Number.isInteger(mk.id)&&mk.id>=0&&
        typeof mk.value==='string'&&mk.value.length<=40){
        entry.mk={id:mk.id,value:mk.value}
      }
      const mini=message.mini
      if(mini&&typeof mini.token==='string'&&mini.token.length<=60&&
        (mini.reaction===null||(Number.isFinite(mini.reaction)&&mini.reaction>=0&&mini.reaction<=1700))){
        input.mini={token:mini.token,reaction:mini.reaction}
      }
    })
  })
  const sweeper=setInterval(()=>{
    for(const {channel,latest} of players.values()){
      if(performance.now()-latest>45000)channel.close()
    }
  },5000)
  return {
    room,seats,
    publish(frame){
      for(const {channel} of players.values()){
        if(channel.open&&channel.bufferSize<2&&(channel.dataChannel?.bufferedAmount??0)<24000){
          channel.send({type:'scene',frame})
        }
      }
    },
    input(seat){
      const entry=players.get(seat)
      if(!entry)return idle()
      if(performance.now()-entry.latest>380){
        entry.held=idle();entry.air=null
        const mk=entry.mk??null;entry.mk=null
        return {...entry.held,mk}
      }
      const input={...entry.held,air:entry.air??null,mk:entry.mk??null}
      entry.held.jump=false;entry.held.tap=false
      if(entry.air)entry.air.attack=false
      entry.mk=null
      return input
    },
    close(){
      if(closed)return
      closed=true;clearInterval(sweeper)
      pending.forEach(channel=>channel.close())
      peer.destroy();players.clear()
    }
  }
}

export function validRoom(room){
  return roomPattern.test(room??'')
}

export async function joinRoom(room,change){
  if(!validRoom(room))throw new Error('room')
  const Peer=await loadPeer()
  const peer=await openPeer(Peer,undefined)
  const channel=peer.connect(room,{serialization:'json',reliable:true,metadata:{protocol}})
  let closed=false,assigned=false
  const timeout=setTimeout(()=>fail('failed'),10000)
  function close(){
    if(closed)return
    closed=true;clearTimeout(timeout);peer.destroy()
  }
  function fail(status){
    if(closed)return
    close();change(status)
  }
  channel.on('error',()=>fail('failed'))
  channel.on('close',()=>fail(assigned?'closed':'failed'))
  peer.on('error',()=>fail('failed'))
  channel.on('data',message=>{
    if(message?.type==='full'){fail('full');return}
    if(!assigned&&message?.type==='seat'&&[1,2,3].includes(message.seat)){
      assigned=true;clearTimeout(timeout);change('ready',message.seat)
    }else if(assigned&&message?.type==='scene')change('scene',message.frame)
  })
  return {
    close,
    send(input){
      if(assigned&&!closed&&channel.open&&channel.bufferSize<8){
        return channel.send({type:'input',...input})!==false
      }
      return false
    }
  }
}
