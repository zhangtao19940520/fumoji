import * as T from "three";
import { Reflector } from "three/addons/objects/Reflector.js";

// World-anchored ripples and lantern reflections on both sides of the pier.
export function tide(art, renderer, width) {
  const mirror =
    renderer.extensions.has("EXT_color_buffer_float") ||
    renderer.extensions.has("EXT_color_buffer_half_float");
  const shader = {
    name: "HarborTide",
    uniforms: {
      color: { value: null },
      tDiffuse: { value: null },
      textureMatrix: { value: new T.Matrix4() },
      clock: { value: 0 },
      art: { value: null },
      moonX: { value: 0.4 },
      reflection: { value: mirror ? 1 : 0 },
    },
    vertexShader: `
 uniform mat4 textureMatrix;
 varying vec4 reflected,clip;
 varying vec3 world;
 void main(){
   world=(modelMatrix*vec4(position,1.)).xyz;
   reflected=textureMatrix*vec4(position,1.);
   clip=projectionMatrix*modelViewMatrix*vec4(position,1.);
   gl_Position=clip;
 }`,
    fragmentShader: `
 uniform sampler2D tDiffuse, art;
 uniform float clock, moonX, reflection;
 varying vec4 reflected,clip;
 varying vec3 world;
 void main(){
   vec2 screen=clip.xy/clip.w*.5+.5;
   vec2 p=floor(world.xz*vec2(36.,62.))/vec2(36.,62.);
   float t=clock;
   float swell=sin(p.x*1.7+p.y*6.+t*1.2)+.4*sin(p.y*13.-t);
   float wave=sin(p.y*49.+p.x*2.7+t*2.+swell)+.58*sin(p.y*87.-p.x*3.1-t*1.5);
   float glint=smoothstep(.45,1.48,wave);
   vec2 jitter=vec2(wave*.008,.014*swell+.021*wave);
   vec3 wash=texture2D(art,vec2(.53+.19*sin(p.x*.29)+jitter.x,.558+jitter.y*.54)).rgb;
   vec3 c=mix(vec3(.003,.044,.088),wash,.45);
   if(reflection>.5){
     vec2 uv=reflected.xy/reflected.w+jitter;
     vec3 mirror=texture2D(tDiffuse,clamp(uv,.002,.998)).rgb;
     c=mix(c,mirror*vec3(.6,.74,.88),.43);
   }
   float silver=exp(-abs(screen.x-moonX+jitter.x*2.)*24.);
   c+=vec3(.71,.89,1.)*silver*(.04+glint*.89);
   float amber=exp(-abs(p.x+2.2+wave*.21)*2.)+exp(-abs(p.x-4.4+wave*.21)*2.);
   c+=vec3(1.,.39,.06)*amber*(.025+glint*.83);
   float edge=length(max(abs(p)-vec2(7.,3.12),0.));
   c*=.46+.54*smoothstep(0.,.8,edge);
   c+=vec3(.12,.46,.54)*exp(-edge*6.)*smoothstep(.6,1.,sin(edge*28.-t*2.+swell))*glint;
   gl_FragColor=vec4(c,1.);
   #include <colorspace_fragment>
 }`,
  };
  const geo = new T.PlaneGeometry(48, 30);
  const sea = mirror
    ? new Reflector(geo, {
        shader,
        textureWidth: width,
        textureHeight: (width * 5) / 8,
        multisample: 0,
        clipBias: 0.002,
      })
    : new T.Mesh(geo, new T.ShaderMaterial(shader));
  sea.rotation.x = -Math.PI / 2;
  sea.position.y = -0.44;
  sea.material.uniforms.art.value = art;
  sea.material.transparent = false;
  sea.renderOrder = -10;
  return sea;
}
