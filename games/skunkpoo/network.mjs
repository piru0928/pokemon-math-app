// QR協力プレイ通信（β1.1.0 横スクロール用）
// ホスト（1P）がゲーム状態を管理し、ゲストは入力を送って状態スナップショットを受け取る。
// 通常はPeerJS（cloud-hoppersのvendorを参照）。?local=1 のときは同一ブラウザ内
// BroadcastChannelでつなぐ（検証・同じ端末の別タブ用）。
export const validRoom=room=>/^[a-z0-9]{8}$/.test(room??'');
const prefix='skunkpoo-forest-';
export const newRoom=()=>Array.from({length:8},()=>'abcdefghjkmnpqrstuvwxyz23456789'[Math.floor(Math.random()*31)]).join('');
const isLocal=()=>new URLSearchParams(location.search).has('local');

async function loadPeer(){
  if(window.Peer)return window.Peer;
  const sources=['../../cloud-hoppers/archipelago/vendor/peerjs-1.5.5.js',
    'https://unpkg.com/peerjs@1.5.5/dist/peerjs.min.js'];
  for(const src of sources){
    try{
      await new Promise((res,rej)=>{
        const s=document.createElement('script');s.src=src;
        s.onload=res;s.onerror=rej;document.head.append(s);
        setTimeout(rej,8000);
      });
      if(window.Peer)return window.Peer;
    }catch{}
  }
  throw new Error('peerjs load failed');
}

/* ---------- ホスト ---------- */
export function createHost({room,onStatus,onJoin,onLeave,onMessage}){
  const seats=new Map();       // seat -> {send,close,token}
  const tokenSeat=new Map();   // token -> seat（再接続で同じ席に戻る）
  let closed=false,peer=null,bc=null;
  const api={
    seats:()=>[ ...seats.keys()].sort(),
    send(seat,msg){seats.get(seat)?.send(msg)},
    broadcast(msg){for(const s of seats.values())s.send(msg)},
    close(){
      closed=true;
      try{api.broadcast({type:'hostEnd'})}catch{}
      setTimeout(()=>{try{peer?.destroy()}catch{} try{bc?.close()}catch{}},250);
    },
  };
  function admit(token,send,closeConn){
    let seat=tokenSeat.get(token);
    if(seat===undefined){
      seat=[1,2,3,4].find(n=>![...tokenSeat.values()].includes(n));
      if(seat===undefined){send({type:'full'});setTimeout(closeConn,300);return null}
      tokenSeat.set(token,seat);
    }
    const prev=seats.get(seat);
    const entry={send,close:closeConn,token,lastSeen:Date.now()};
    seats.set(seat,entry);
    if(prev&&prev!==entry)prev.close();
    send({type:'seat',seat});
    onJoin(seat);
    return {
      message(msg){if(seats.get(seat)===entry){entry.lastSeen=Date.now();onMessage(seat,msg)}},
      leave(){
        if(seats.get(seat)!==entry)return;
        seats.delete(seat);
        onLeave(seat);
      },
    };
  }
  const heartbeat=setInterval(()=>{
    if(closed){clearInterval(heartbeat);return}
    for(const [seat,entry] of [...seats])
      if(Date.now()-entry.lastSeen>5000){
        seats.delete(seat);try{entry.close()}catch{} onLeave(seat);
      }
  },1000);
  if(isLocal()){
    bc=new BroadcastChannel('skunkpoo-'+room);
    const handlers=new Map();
    bc.onmessage=e=>{
      const d=e.data;if(!d||d.to!=='host')return;
      if(d.msg?.type==='hello'){
        const h=admit(d.msg.token,
          msg=>bc.postMessage({to:d.from,msg}),
          ()=>{});
        if(h)handlers.set(d.from,h);
      }else if(d.msg?.type==='bye'){
        handlers.get(d.from)?.leave();handlers.delete(d.from);
      }else handlers.get(d.from)?.message(d.msg);
    };
    onStatus('へやを 作りました。QRかリンクで よべます。');
    return api;
  }
  loadPeer().then(Peer=>{
    if(closed)return;
    peer=new Peer(prefix+room);
    peer.on('open',()=>onStatus('へやを 作りました。QRかリンクで よべます。'));
    peer.on('error',err=>{
      if(err?.type==='unavailable-id')onStatus('このへやは すでに使われています。作り直してください。');
      else onStatus('接続できません。通信を確認してください。');
    });
    peer.on('connection',conn=>{
      const token=conn.metadata?.token;
      if(typeof token!=='string'||token.length>80){conn.close();return}
      conn.on('open',()=>{
        const h=admit(token,
          msg=>{if(conn.open)conn.send(msg)},
          ()=>{try{conn.close()}catch{}});
        if(!h)return;
        conn.on('data',msg=>h.message(msg));
        conn.on('close',()=>h.leave());
        conn.on('error',()=>h.leave());
      });
    });
  }).catch(()=>onStatus('通信ライブラリを読み込めませんでした。'));
  return api;
}

/* ---------- ゲスト ---------- */
export function createGuest({room,onStatus,onMessage,onClose}){
  let closed=false,peer=null,conn=null,bc=null,seat=null;
  const clientId='c'+Math.random().toString(36).slice(2,10);
  let token;
  try{
    token=localStorage.getItem('skunkpoo-seat:'+room);
    if(!token){token=Math.random().toString(36).slice(2)+Date.now().toString(36);
      localStorage.setItem('skunkpoo-seat:'+room,token)}
  }catch{token=Math.random().toString(36).slice(2)}
  const api={
    get seat(){return seat},
    send(msg){
      if(bc)bc.postMessage({to:'host',from:clientId,msg});
      else if(conn?.open)conn.send(msg);
    },
    reconnect(){if(!closed)connect()},
    close(){
      closed=true;
      try{api.send({type:'bye'})}catch{}
      setTimeout(()=>{try{conn?.close()}catch{} try{peer?.destroy()}catch{} try{bc?.close()}catch{}},150);
    },
  };
  function handle(msg){
    if(msg?.type==='seat'){seat=msg.seat;onStatus('へやに つながった！動物を えらんでね。')}
    if(msg?.type==='full')onStatus('このへやは いっぱいです（最大4人まで参加できます）。');
    onMessage(msg);
  }
  function connect(){
    if(isLocal()){
      bc?.close();
      bc=new BroadcastChannel('skunkpoo-'+room);
      bc.onmessage=e=>{if(e.data?.to===clientId)handle(e.data.msg)};
      bc.postMessage({to:'host',from:clientId,msg:{type:'hello',token}});
      onStatus('へやに つないでいます…');
      return;
    }
    loadPeer().then(Peer=>{
      if(closed)return;
      peer?.destroy();
      peer=new Peer();
      peer.on('open',()=>{
        conn=peer.connect(prefix+room,{reliable:true,metadata:{token}});
        conn.on('open',()=>onStatus('へやに つないでいます…'));
        conn.on('data',handle);
        conn.on('close',()=>{if(!closed)onClose()});
        conn.on('error',()=>{if(!closed)onClose()});
      });
      peer.on('error',()=>{if(!closed)onClose()});
    }).catch(()=>onStatus('通信ライブラリを読み込めませんでした。'));
  }
  connect();
  const ping=setInterval(()=>{if(closed){clearInterval(ping);return}api.send({type:'ping'})},2000);
  addEventListener('beforeunload',()=>{try{api.send({type:'bye'})}catch{}});
  return api;
}
