import {drawHeroModel} from './actors.js?v=32'
import {heroes} from './world.js?v=33'

export function paintTitlePopo(canvas){
  const ctx=canvas.getContext('2d')
  const project=(x,z,y)=>({x:160+x*2.7,y:224-(y+z*.37)*2.7,s:2.7,depth:z-y*.37})
  drawHeroModel(ctx,project,{hero:heroes[0],x:0,z:0,dx:-.3,dz:-1,
    grounded:false,floating:true,power:'breeze',vy:0},0,.7,0,true,null,0,.37)
}
