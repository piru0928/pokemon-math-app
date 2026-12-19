export const validRoom=room=>/^[a-z0-9]{8}$/.test(room??'')
const prefix='skunkpoo-forest-'
const axis=value=>Number.isFinite(value)?Math.max(-1,Math.min(1,value)):0
export function connectRoom({room,host,onStatus,onSeat,onFrame}){
  const connections=new Map(),reservations=new Map()
  let channel,seat=-1,closed=false
  const peer=host?new Peer(prefix+room):new Peer()
  function guestJoin(){
    if(closed||host||!peer.open)return
    const key='skunkpoo-seat:'+room
    let token
    try{
      token=localStorage.getItem(key)
      if(!token){token=crypto.randomUUID();localStorage.setItem(key,token)}
    }catch{token=crypto.randomUUID()}
    channel=peer.connect(prefix+room,{reliable:true,metadata:{token}})
    channel.on('data',packet=>{
      if(packet?.type==='seat'){seat=packet.seat;onSeat(seat);onStatus('へやに つながった！')}
      if(packet?.type==='frame')onFrame(packet.world)
      if(packet?.type==='full')onStatus('このへやは いっぱいです。')
    })
    channel.on('close',()=>onStatus('接続が切れました。「もう一度つなぐ」を押してください。'))
    channel.on('error',()=>onStatus('通信に失敗しました。もう一度つないでください。'))
  }
  peer.on('open',()=>host?onStatus('へやを 作りました。リンクかQRで よべます。'):guestJoin())
  peer.on('error',()=>onStatus('接続できません。通信と招待リンクを確認してください。'))
  peer.on('connection',conn=>{
    if(!host){conn.close();return}
    const token=conn.metadata?.token
    if(typeof token!=='string'||token.length>80){conn.close();return}
    conn.on('open',()=>{
      let id=reservations.get(token)
      if(id===undefined)id=[1,2,3,4].find(n=>![...reservations.values()].includes(n))
      if(id===undefined){conn.send({type:'full'});setTimeout(()=>conn.close(),200);return}
      reservations.set(token,id)
      const previous=connections.get(id)
      const entry={conn,at:performance.now(),input:{x:0,y:0}}
      connections.set(id,entry);previous?.conn.close()
      conn.send({type:'seat',seat:id})
      conn.on('data',data=>{
        if(connections.get(id)!==entry||data?.type!=='input')return
        entry.at=performance.now()
        const input=entry.input
        input.x=axis(data.x);input.y=axis(data.y)
        input.skill ||= data.skill===true
        input.warp ||= data.warp===true
        if(Number.isInteger(data.revive)&&data.revive>=0&&data.revive<5)input.revive=data.revive
      })
    })
  })
  return {
    reconnect(){if(!host){channel?.close();guestJoin()}},
    reserved(){return [...reservations.values()]},
    inputs(){
      const result={}
      for(const [id,{at,input}] of connections){
        if(performance.now()-at>=3000)continue
        result[id]={...input};input.skill=input.warp=false;delete input.revive
      }
      return result
    },
    input(data){if(channel?.open&&seat>=1){channel.send({type:'input',...data});return true}return false},
    publish(world){for(const {conn} of connections.values())if(conn.open&&(conn.dataChannel?.bufferedAmount??0)<32000)conn.send({type:'frame',world})},
    close(){closed=true;peer.destroy()}
  }
}
