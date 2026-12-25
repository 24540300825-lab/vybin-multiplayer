// HANA cho nhân vật trong studio photobooth (chạy động, không dùng màu bake):
//  • HANA NPR (da, tóc, lông mày): viết lại HANA_NPR_Surface của add-on (hana/npr/nodes.py) — light capture → brush breakup →
//    vùng bóng / mid tone / sáng / highlight → màu tại chỗ (texture × da mặt, pigment, sợi tóc) → màu theo vùng, nét cọ, rim,
//    dải bóng tóc, nét sợi → pattern (gạch bóng) → hạt giấy. Thông số = report HANA (extras.hana_npr, màu sRGB như bảng HANA).
//  • HANA Surface (áo, váy, râu, kính, rèm…): mô hình Dynamic của hana-three.js — pigment (bake, không chứa ánh sáng) + data
//    (R = lệch tone, G = cạnh lồi) + hana_params_json → tone từ đèn studio → màu vùng sáng / tối / highlight + rim.
// Ánh sáng: KEY (hướng đèn chính) + CAPTURE (tổng Lambert của các đèn studio, như Shader to RGB của EEVEE).
import * as THREE from 'three';
import {BL_GROUPS, BL_MATS} from './npr-graphs.js';
import {BL_LIB} from './blender-glsl.js';

export const BLU = {
  uBLPos: {value: [new THREE.Vector3(-0.3072, -10.7317, 2.7652), new THREE.Vector3(-1.4083, -4.5799, 0.6359)]},
  uBLPow: {value: [new THREE.Vector3(1, 0.4818725, 0.3729922).multiplyScalar(14481.546875), new THREE.Vector3(250, 250, 250)]},
  uBLSpotDir: {value: new THREE.Vector3(-0.0062, 0.9998, -0.0179).normalize()},
  uBLSpot: {value: new THREE.Vector2(Math.cos(0.6377432 / 2), 1.0)},
  uBLExpo: {value: 1.0},
};
export const SU = {           // uniform dùng chung (studio cập nhật mỗi khung hình)
  uLZ: {value: 0}, uNoise3D: {value: null}, uHash3D: {value: null},
  uKeyDir: {value: new THREE.Vector3(0.3, 0.5, 0.8).normalize()},
  uLPos: {value: [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()]},
  uLCol: {value: [new THREE.Vector3(1, 1, 1), new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 0, 0)]},
  uLAmb: {value: 0.06},       // ánh sáng trời (World) quy đổi
  uCapGain: {value: 1.0},     // hiệu chỉnh capture = Blender
  uHSunK: {value: 1.0}, uHAmbK: {value: 1.0},
  uTime: {value: 0},
  ...BLU,
  uRimBoost: {value: 1.0}, uRimTint: {value: new THREE.Color(1, 1, 1)},
  uShDbg: {value: 0}, uShMap: {value: null}, uAOTex: {value: null}, uAOOn: {value: 0}, uRes: {value: new THREE.Vector2(1, 1)}, uShMat: {value: new THREE.Matrix4()}, uShOn: {value: 0}, uKeyIdx: {value: 0}, uShTexel: {value: 1 / 2048},
  uAKey: {value: new THREE.Vector4(-0.55, 0.62, 0.56, 0)}, uAShTint: {value: new THREE.Vector3(0.83, 0.72, 0.81)}, uAThr: {value: new THREE.Vector2(0.12, 0.22)}, uACast: {value: 0.5}, uASat: {value: 1.08},
  uGLift: {value: new THREE.Vector3(0, 0, 0)}, uGGamma: {value: new THREE.Vector3(1, 1, 1)}, uGGain: {value: new THREE.Vector3(1, 1, 1)}, uGSat: {value: 1},
};

const lin = (a, d = [1, 1, 1]) => { const v = Array.isArray(a) ? a : d; return new THREE.Color().setRGB(v[0], v[1], v[2], THREE.SRGBColorSpace); };
const linRaw = (a, d = [1, 1, 1]) => { const v = Array.isArray(a) ? a : d; return new THREE.Color(v[0], v[1], v[2]); };
const num = (v, d) => (typeof v === 'number' && isFinite(v) ? v : (typeof v === 'boolean' ? (v ? 1 : 0) : d));
const ENUM = {
  pa_type: {HATCH: 0, CROSS: 1, HALFTONE: 2, SCREENTONE: 3, PENCIL: 4, STIPPLE: 5},
  pa_space: {SCREEN: 0, ANCHORED: 1, OBJECT: 2, UV: 3},
  pa_target: {SHADOW: 0, MID: 1, SHADOW_MID: 2, LIGHT: 3, ALL: 4},
  pig_target: {ALL: 0, LIGHT: 1, SHADOW: 2},
  hair_flow: {CROWN: 0, UV_V: 1, UV_U: 2},
  light_mode: {KEY: 0, CAPTURE: 1},
};
const en = (k, v, d = 0) => (ENUM[k] && v in ENUM[k] ? ENUM[k][v] : d);

// ------------------------------------------------------------------ GLSL dùng chung
const NOISE = `
#ifndef LZ_DECL
#define LZ_DECL
uniform int uLZ;
#endif
vec4 hPerm( vec4 x ) { return mod( ( ( x * 34.0 ) + 1.0 ) * x, 289.0 ); }
vec4 hTaylor( vec4 r ) { return 1.79284291400159 - 0.85373472095314 * r; }
vec3 hFade( vec3 t ) { return t * t * t * ( t * ( t * 6.0 - 15.0 ) + 10.0 ); }
float hCnoise( vec3 P ) {
  vec3 Pi0 = floor( P ), Pi1 = Pi0 + vec3( 1.0 ); Pi0 = mod( Pi0, 289.0 ); Pi1 = mod( Pi1, 289.0 );
  vec3 Pf0 = fract( P ), Pf1 = Pf0 - vec3( 1.0 );
  vec4 ix = vec4( Pi0.x, Pi1.x, Pi0.x, Pi1.x ), iy = vec4( Pi0.yy, Pi1.yy ), iz0 = Pi0.zzzz, iz1 = Pi1.zzzz;
  vec4 ixy = hPerm( hPerm( ix ) + iy ), ixy0 = hPerm( ixy + iz0 ), ixy1 = hPerm( ixy + iz1 );
  vec4 gx0 = ixy0 / 7.0, gy0 = fract( floor( gx0 ) / 7.0 ) - 0.5; gx0 = fract( gx0 ); vec4 gz0 = vec4( 0.5 ) - abs( gx0 ) - abs( gy0 ); vec4 sz0 = step( gz0, vec4( 0.0 ) );
  gx0 -= sz0 * ( step( 0.0, gx0 ) - 0.5 ); gy0 -= sz0 * ( step( 0.0, gy0 ) - 0.5 );
  vec4 gx1 = ixy1 / 7.0, gy1 = fract( floor( gx1 ) / 7.0 ) - 0.5; gx1 = fract( gx1 ); vec4 gz1 = vec4( 0.5 ) - abs( gx1 ) - abs( gy1 ); vec4 sz1 = step( gz1, vec4( 0.0 ) );
  gx1 -= sz1 * ( step( 0.0, gx1 ) - 0.5 ); gy1 -= sz1 * ( step( 0.0, gy1 ) - 0.5 );
  vec3 g000 = vec3( gx0.x, gy0.x, gz0.x ), g100 = vec3( gx0.y, gy0.y, gz0.y ), g010 = vec3( gx0.z, gy0.z, gz0.z ), g110 = vec3( gx0.w, gy0.w, gz0.w );
  vec3 g001 = vec3( gx1.x, gy1.x, gz1.x ), g101 = vec3( gx1.y, gy1.y, gz1.y ), g011 = vec3( gx1.z, gy1.z, gz1.z ), g111 = vec3( gx1.w, gy1.w, gz1.w );
  vec4 n0 = hTaylor( vec4( dot( g000, g000 ), dot( g010, g010 ), dot( g100, g100 ), dot( g110, g110 ) ) );
  g000 *= n0.x; g010 *= n0.y; g100 *= n0.z; g110 *= n0.w;
  vec4 n1 = hTaylor( vec4( dot( g001, g001 ), dot( g011, g011 ), dot( g101, g101 ), dot( g111, g111 ) ) );
  g001 *= n1.x; g011 *= n1.y; g101 *= n1.z; g111 *= n1.w;
  float n000 = dot( g000, Pf0 ), n100 = dot( g100, vec3( Pf1.x, Pf0.yz ) ), n010 = dot( g010, vec3( Pf0.x, Pf1.y, Pf0.z ) ), n110 = dot( g110, vec3( Pf1.xy, Pf0.z ) );
  float n001 = dot( g001, vec3( Pf0.xy, Pf1.z ) ), n101 = dot( g101, vec3( Pf1.x, Pf0.y, Pf1.z ) ), n011 = dot( g011, vec3( Pf0.x, Pf1.yz ) ), n111 = dot( g111, Pf1 );
  vec3 f = hFade( Pf0 );
  vec4 nz = mix( vec4( n000, n100, n010, n110 ), vec4( n001, n101, n011, n111 ), f.z );
  vec2 nyz = mix( nz.xy, nz.zw, f.y );
  return 2.2 * mix( nyz.x, nyz.y, f.x );
}
// ~ Blender Noise Texture "Fac" (scale 1, detail 3, roughness 0.5): 0..1 quanh 0.5
float hFbm( vec3 p ) { float s = 0.0, a = 1.0, w = 0.0; for ( int i = 0; i < 4 + uLZ; i++ ) { s += a * hCnoise( p ); w += a; a *= 0.5; p *= 2.0; } return clamp( 0.5 + 0.225 * s / w, 0.0, 1.0 ); }   // độ phân tán ≈ Noise Texture của Blender (Perlin 3D, detail 3, roughness 0.5)
float hHash( float n, float k ) { return fract( sin( n * 12.9898 + k * 78.233 ) * 43758.5453 ); }
vec3 hHash3( vec3 p ) { p = fract( p * vec3( 0.1031, 0.1030, 0.0973 ) ); p += dot( p, p.yxz + 33.33 ); return fract( ( p.xxy + p.yxx ) * p.zyx ); }
float hCell( vec3 p ) { vec3 b = floor( p ), f = fract( p ); float md = 9.0; vec3 mc = b;
  for ( int z = -1; z <= 1 + uLZ; z++ ) for ( int y = -1; y <= 1 + uLZ; y++ ) for ( int x = -1; x <= 1 + uLZ; x++ ) { vec3 o = vec3( x, y, z ); vec3 d = o + 0.5 - f; float dd = dot( d, d ); if ( dd < md ) { md = dd; mc = b + o; } }
  return hHash3( mc ).x; }
float hSm( float a, float b, float x ) { float t = clamp( ( x - a ) / max( b - a, 1e-5 ), 0.0, 1.0 ); return t * t * ( 3.0 - 2.0 * t ); }
float hLum( vec3 c ) { return dot( c, vec3( 0.2126, 0.7152, 0.0722 ) ); }
vec2 hRot( vec2 p, float deg ) { float a = radians( deg ), c = cos( a ), s = sin( a ); return vec2( p.x * c - p.y * s, p.x * s + p.y * c ); }
vec3 hRgb2hsv( vec3 c ) { vec4 K = vec4( 0.0, -1.0 / 3.0, 2.0 / 3.0, -1.0 ); vec4 p = mix( vec4( c.bg, K.wz ), vec4( c.gb, K.xy ), step( c.b, c.g ) );
  vec4 q = mix( vec4( p.xyw, c.r ), vec4( c.r, p.yzx ), step( p.x, c.r ) ); float d = q.x - min( q.w, q.y );
  return vec3( abs( q.z + ( q.w - q.y ) / ( 6.0 * d + 1e-10 ) ), d / ( q.x + 1e-10 ), q.x ); }
vec3 hHsv2rgb( vec3 c ) { vec3 p = abs( fract( c.xxx + vec3( 1.0, 2.0 / 3.0, 1.0 / 3.0 ) ) * 6.0 - 3.0 ); return c.z * mix( vec3( 1.0 ), clamp( p - 1.0, 0.0, 1.0 ), c.y ); }
uniform vec3 uGLift, uGGamma, uGGain; uniform float uGSat;
// grade kiểu lift / gamma / gain (trên giá trị hiển thị) + bão hoà — khớp nhân vật với nền của từng map
vec3 hGrade( vec3 lin ) {
  vec3 c = pow( max( lin, 0.0 ), vec3( 1.0 / 2.2 ) );
  // màu môi trường chủ yếu ở midtone; highlight / shadow chỉ ám nhẹ (không đục vàng highlight, không đục sữa vùng tối);
  // giữ nguyên độ sáng (chia theo luma của màu gain) → không làm tối / bẩn màu
  float lv = dot( c, vec3( 0.2126, 0.7152, 0.0722 ) );
  float mid = smoothstep( 0.0, 0.35, lv ) * ( 1.0 - smoothstep( 0.62, 0.95, lv ) );
  vec3 g = mix( vec3( 1.0 ), uGGain, mix( 0.2, 1.0, mid ) ); g /= max( 1e-3, dot( g, vec3( 0.2126, 0.7152, 0.0722 ) ) );
  c = c * g + uGLift * ( 1.0 - c ) * 0.3;
  c = pow( max( c, 0.0 ), 1.0 / max( uGGamma, vec3( 0.05 ) ) );
  float l = dot( c, vec3( 0.2126, 0.7152, 0.0722 ) ); c = mix( vec3( l ), c, uGSat );
  return pow( max( c, 0.0 ), vec3( 2.2 ) );
}
vec3 hSoftLight( vec3 a, vec3 b ) { return mix( 2.0 * a * b + a * a * ( 1.0 - 2.0 * b ), sqrt( max( a, 0.0 ) ) * ( 2.0 * b - 1.0 ) + 2.0 * a * ( 1.0 - b ), step( 0.5, b ) ); }
`;

const LIGHT = `
uniform vec3 uKeyDir; uniform vec3 uLPos[3]; uniform vec3 uLCol[3]; uniform float uLAmb, uCapGain, uTime;
uniform sampler2D uShMap; uniform mat4 uShMat; uniform float uShOn, uKeyIdx, uShTexel, uShDbg;
uniform vec4 uAKey; uniform vec3 uAShTint; uniform vec2 uAThr; uniform float uACast, uASat;   // lớp sáng-tối anime (photobooth)
// bóng đổ từ đèn chính (shadow map tự render trong studio): 1 = sáng, 0 = bị che
float hShadow( vec3 P, vec3 N ) {
  if ( uShOn < 0.5 ) return 1.0;
  vec4 s = uShMat * vec4( P + N * 0.0025, 1.0 ); vec3 q = s.xyz / s.w * 0.5 + 0.5;
  if ( q.x < 0.0 || q.x > 1.0 || q.y < 0.0 || q.y > 1.0 || q.z > 1.0 ) return 1.0;
  // PCF 4×4 có trọng số song tuyến (bóng mềm, không vỡ ô)
  vec2 tc = q.xy / uShTexel - 0.5, f = fract( tc ), b = ( floor( tc ) + 0.5 ) * uShTexel;
  float sum = 0.0, wsum = 0.0;
  for ( int i = -1; i <= 2 + uLZ; i++ ) for ( int j = -1; j <= 2 + uLZ; j++ ) {
    float wx = i == -1 ? 1.0 - f.x : i == 2 ? f.x : 1.0, wy = j == -1 ? 1.0 - f.y : j == 2 ? f.y : 1.0;
    float d = texture2D( uShMap, b + vec2( i, j ) * uShTexel ).r; sum += wx * wy * step( q.z - 0.00015, d ); wsum += wx * wy; }
  return sum / wsum;
}
#ifdef HANA_LITE
// graph gọi Shader-to-RGB nhiều lần / pixel (N, −N, pháp tuyến bump…) → bóng đổ PCF 16 mẫu chỉ lấy 1 lần
float gShC = -1.0; vec3 gShN = vec3( 0.0, 1.0, 0.0 );   // gShN = pháp tuyến hình học (hướng về camera), đặt trong main
float hShadowC( vec3 P, vec3 N ) { if ( gShC < 0.0 ) gShC = hShadow( P, gShN ); return gShC; }
#else
#define hShadowC hShadow
#endif
uniform vec3 uBLPos[2]; uniform vec3 uBLPow[2]; uniform vec3 uBLSpotDir; uniform vec2 uBLSpot; uniform float uBLExpo;
// = Shader to RGB của Diffuse trắng trong EEVEE với đèn của scene (toạ độ Blender, World đen): Σ P·cosθ/(4π²d²)·màu; Spot: cone + bóng đổ
#ifdef HANA_OUT
// ngoài map: Shader-to-RGB của Diffuse trắng dưới mặt trời + trời / đất + đèn đêm của game (cùng thang giá trị với đèn studio)
uniform float uFur; uniform vec4 uFuE; uniform vec3 uFuB, uFuH, uFuM, uFuD; uniform vec3 uOExpo; uniform vec4 uORKey, uORRim; uniform float uORHair; uniform vec3 uORKeyC, uORShC, uORRimC; uniform vec3 uOSunDir, uOSunC, uOSkyC, uOGndC; uniform vec4 uOLP[ 6 ]; uniform vec3 uOLC; uniform float uOLN;
vec3 hCaptureB( vec3 Nw, vec3 Pw ) {
  vec3 s = uOSunC * max( dot( Nw, uOSunDir ), 0.0 ) + mix( uOGndC, uOSkyC, 0.5 + 0.5 * Nw.y );
  for ( int i = 0; i < 6; i++ ) { if ( float( i ) >= uOLN ) break; vec3 d = uOLP[ i ].xyz - Pw; float r2 = max( dot( d, d ), 1e-3 );
    s += uOLC * uOLP[ i ].w * max( dot( Nw, d * inversesqrt( r2 ) ), 0.0 ) / r2; }
  return s;
}
#else
vec3 hCaptureB( vec3 Nw, vec3 Pw ) {
  vec3 N = vec3( Nw.x, -Nw.z, Nw.y ), P = vec3( Pw.x, -Pw.z, Pw.y ), s = vec3( 0.0 );
  for ( int i = 0; i < 2; i++ ) {
    vec3 d = uBLPos[ i ] - P; float r2 = max( dot( d, d ), 1e-4 ); vec3 L = d * inversesqrt( r2 );
    float k = max( dot( N, L ), 0.0 ) / ( 39.4784176 * r2 );
    if ( i == 0 ) { float c = dot( -L, uBLSpotDir ); k *= smoothstep( 0.0, 1.0, ( c - uBLSpot.x ) / max( ( 1.0 - uBLSpot.x ) * uBLSpot.y, 1e-4 ) ); k *= hShadowC( Pw, Nw ); }
    s += uBLPow[ i ] * k;
  }
  return s * uBLExpo;
}
#endif
float hCapture( vec3 N, vec3 P ) { return hLum( hCaptureB( N, P ) ); }
vec3 hCaptureCol( vec3 N, vec3 P ) { return hCaptureB( N, P ); }
`;

const VERT = `
#include <common>
#include <uv_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
attribute vec2 _hana_uv;
#ifdef HANA_LITE
attribute vec2 _bakeuv; varying vec2 vBk;   // UV atlas nướng HANA (phần tĩnh của graph)
#endif
#if defined( USE_SKINNING ) && defined( HANA_DQ )
// Skinning Dual Quaternion = Armature modifier "Preserve Volume" của Blender. Mỗi xương: DQ phần cứng + ma trận scale quanh đầu xương
// (đúng mat4_to_dquat của Blender, tính trên CPU → uDQTex: 6 texel/xương: quat, dual, 3 hàng scale, cờ scale)
uniform highp sampler2D uDQTex;
// trọng số đầy đủ từ .blend (tới 16 influence/đỉnh — glTF chỉ giữ 4, cape/cổ áo lông bị răng cưa khi gập)
#if HANA_SKIN_K > 1
attribute vec4 skinIndex1, skinWeight1;
#endif
#if HANA_SKIN_K > 2
attribute vec4 skinIndex2, skinWeight2;
#endif
#if HANA_SKIN_K > 3
attribute vec4 skinIndex3, skinWeight3;
#endif
void dqFetch( float b, out vec4 q, out vec4 d, out mat4 S, out float sw ) {
  int y = int( b );
  q = texelFetch( uDQTex, ivec2( 0, y ), 0 ); d = texelFetch( uDQTex, ivec2( 1, y ), 0 );
  S = transpose( mat4( texelFetch( uDQTex, ivec2( 2, y ), 0 ), texelFetch( uDQTex, ivec2( 3, y ), 0 ), texelFetch( uDQTex, ivec2( 4, y ), 0 ), vec4( 0.0, 0.0, 0.0, 1.0 ) ) );
  sw = texelFetch( uDQTex, ivec2( 5, y ), 0 ).x;
}
void dqAdd( vec4 ix, vec4 wt, inout vec4 dQ, inout vec4 dD, inout vec4 q0, inout mat4 dSS, inout float dSW, inout float dTot ) {
  for ( int k = 0; k < 4; k++ ) {
    float w = wt[ k ]; if ( w <= 0.0 ) continue;
    vec4 q, d; mat4 S; float sw; dqFetch( ix[ k ], q, d, S, sw );
    if ( dot( dQ, q ) < 0.0 ) { q = -q; d = -d; }   // như add_weighted_dq_dq của Blender: so với TỔNG đang cộng dồn
    dQ += w * q; dD += w * d; dTot += w;
    if ( sw > 0.5 ) { dSS += w * S; dSW += w; }
  }
}
vec3 dqRot( vec4 q, vec3 v ) { return v + 2.0 * cross( q.xyz, cross( q.xyz, v ) + q.w * v ); }
#endif
#ifdef HANA_DNRM
attribute vec3 _dnrm;   // pháp tuyến tính lại từ hình ĐÃ biến dạng (shape key + DQ), như Blender (deformNormals)
#endif
varying vec3 vWN; varying vec3 vWP; varying vec3 vObj; varying vec3 vVP; varying vec3 vOrgV; varying vec2 vUv0; varying vec2 vHUv; varying vec3 vObjS;
void main() {
  #include <uv_vertex>
  #include <beginnormal_vertex>
  #include <morphnormal_vertex>
  #include <skinbase_vertex>
  #if defined( USE_SKINNING ) && defined( HANA_DQ )
  vec4 dQ = vec4( 0.0 ), dD = vec4( 0.0 ), q0 = vec4( 0.0 ); mat4 dSS = mat4( 0.0 ); float dSW = 0.0, dTot = 0.0;
  dqAdd( skinIndex, skinWeight, dQ, dD, q0, dSS, dSW, dTot );
  #if HANA_SKIN_K > 1
  dqAdd( skinIndex1, skinWeight1, dQ, dD, q0, dSS, dSW, dTot );
  #endif
  #if HANA_SKIN_K > 2
  dqAdd( skinIndex2, skinWeight2, dQ, dD, q0, dSS, dSW, dTot );
  #endif
  #if HANA_SKIN_K > 3
  dqAdd( skinIndex3, skinWeight3, dQ, dD, q0, dSS, dSW, dTot );
  #endif
  if ( dSW > 0.0 ) { float a = dTot - dSW; dSS[0][0] += a; dSS[1][1] += a; dSS[2][2] += a; dSS[3][3] += a; dSS *= 1.0 / dTot; } else dSS = mat4( 1.0 );
  { float ln = max( length( dQ ), 1e-8 ); dQ /= ln; dD /= ln; }
  #ifndef HANA_DNRM   // normal tính sẵn từ hình đã biến dạng → bỏ phần xoay normal (đỡ inverse mat3 mỗi đỉnh)
  { vec3 nW = ( bindMatrix * vec4( objectNormal, 0.0 ) ).xyz; if ( dSW > 0.0 ) nW = transpose( inverse( mat3( dSS ) ) ) * nW;
    objectNormal = ( bindMatrixInverse * vec4( dqRot( dQ, nW ), 0.0 ) ).xyz; }
  #endif
  #else
  #include <skinnormal_vertex>
  #endif
  #ifdef HANA_DNRM
  objectNormal = _dnrm;
  #endif
  #include <defaultnormal_vertex>
  #include <begin_vertex>
  vObj = vec3( position.x, -position.z, position.y );       // toạ độ Object của Blender (Z lên) — bám theo bề mặt khi nhân vật cử động
  #include <morphtarget_vertex>
  #if defined( USE_SKINNING ) && defined( HANA_DQ )
  {
    vec3 dp = ( dSS * ( bindMatrix * vec4( transformed, 1.0 ) ) ).xyz;
    dp = dqRot( dQ, dp ) + 2.0 * ( dQ.w * dD.xyz - dD.w * dQ.xyz + cross( dQ.xyz, dD.xyz ) );
    transformed = ( bindMatrixInverse * vec4( dp, 1.0 ) ).xyz;
  }
  #else
  #include <skinning_vertex>
  #endif
  vObjS = transformed;
  #include <project_vertex>
  #ifdef HANA_DPUSH
  // chỉ lùi độ sâu (x, y trên màn hình giữ nguyên): lớp lót sát mặt trong của lớp ngoài (vd thân trong của Bin dưới quần, cách vài mm) không lòi lên
  { vec4 q = projectionMatrix * vec4( mvPosition.xy, mvPosition.z - float( HANA_DPUSH ), 1.0 ); gl_Position.z = q.z / q.w * gl_Position.w; }
  #endif
  #include <logdepthbuf_vertex>
  #include <clipping_planes_vertex>
  #include <worldpos_vertex>
  vWP = ( modelMatrix * vec4( transformed, 1.0 ) ).xyz;
  vWN = normalize( ( modelMatrix * vec4( objectNormal, 0.0 ) ).xyz );
  vVP = mvPosition.xyz;
  vOrgV = ( modelViewMatrix * vec4( 0.0, 0.0, 0.0, 1.0 ) ).xyz;
  vUv0 = uv;
  #ifdef HANA_LITE
  vBk = _bakeuv;
  #endif
  #ifdef HANA_UV
   vHUv = _hana_uv;
  #else
   vHUv = vUv0;
  #endif
}`;

// ------------------------------------------------------------------ HANA NPR (da / tóc / lông mày)
const NPR_FRAG = `
${NOISE}
${LIGHT}
uniform sampler2D uTex; uniform float uHasTex; uniform vec3 uTexCol;
uniform float uFace, uLightMode, uExposure, uLitBright; uniform vec3 uLitTint;
uniform vec3 uShC; uniform float uThr, uShSoft, uShMul, uShAmt;
uniform float uMidOn, uMidSize, uMidSoft, uMidAmt; uniform vec3 uMidC;
uniform float uHiOn, uHiThr, uHiSoft, uHiAmt; uniform vec3 uHiC;
uniform float uSpOn, uSpSize, uSpSoft, uSpAmt; uniform vec3 uSpC;
uniform float uRimOn, uRimW, uRimS, uRimAmt, uRimAw; uniform vec3 uRimC;
uniform float uBrOn, uBrScale, uBrStretch, uBrAngle, uBrBreak, uBrGaps, uBrTex;
uniform float uStOn, uStDens, uStLen, uStCon, uStLines, uFlow;
uniform float uBandOn, uBandW, uBandShift, uBandBreak, uBandAmt; uniform vec3 uBandC, uBandAcc;
uniform float uPigOn, uPigAmt, uPigScale, uPigStretch, uPigSoft, uPigCov, uPigTgt; uniform vec3 uPig1, uPig2, uPig3, uPig4;
uniform float uPaOn, uPaType, uPaSpace, uPaTgt, uPaAmt, uPaDens, uPaThick, uPaRot, uPaSoft, uPaTone, uPaJit; uniform vec3 uPaC;
uniform float uProtect, uFx, uGrain, uGrainScale; uniform vec3 uPaperC;
uniform float uRimBoost; uniform vec3 uRimTint;
varying vec3 vWN; varying vec3 vWP; varying vec3 vObj; varying vec3 vVP; varying vec3 vOrgV; varying vec2 vUv0; varying vec2 vHUv;
float fracLine( float v, float th, float soft ) { float d = abs( fract( v ) - 0.5 ) * 2.0; return 1.0 - hSm( th - soft, th + soft, d ); }
float pattern( float tone ) {
  vec2 s = vVP.xy / max( -vVP.z, 1e-4 ), o = vOrgV.xy / max( -vOrgV.z, 1e-4 );
  vec2 uv = uPaSpace < 0.5 ? s : uPaSpace < 1.5 ? s - o : uPaSpace < 2.5 ? vec2( vObj.y * 0.7 + vObj.x, vObj.z ) : vUv0;
  vec2 q = hRot( uv * uPaDens, uPaRot );
  float th = uPaThick * mix( 1.0, clamp( tone * 1.4, 0.0, 1.0 ), uPaTone );
  float j = ( hFbm( vec3( q.x * 0.15, q.y * 0.02, 3.0 ) ) - 0.5 ) * uPaJit;
  float hatch = fracLine( q.y + j, th, uPaSoft );
  if ( uPaType < 0.5 ) return hatch;
  float l2 = fracLine( q.x - j, th, uPaSoft ), gate = hSm( 0.45, 0.6, tone + ( 1.0 - uPaTone ) );
  if ( uPaType < 1.5 ) return max( hatch, l2 * gate );
  vec2 f = fract( q ) - 0.5; float dl = length( f );
  float rh = sqrt( clamp( uPaThick * 2.0 * mix( 1.0, tone * 1.4, uPaTone ), 0.0, 1.0 ) ) * 0.575;
  if ( uPaType < 2.5 ) return 1.0 - hSm( rh - uPaSoft, rh + uPaSoft, dl );
  float rs = uPaThick * 0.8; return 1.0 - hSm( rs - uPaSoft, rs + uPaSoft, dl );
}
void main() {
  vec3 V = normalize( cameraPosition - vWP ), N = normalize( vWN ); float gFold = 0.0;
  { float d = dot( N, V );   // pháp tuyến quay lưng camera: mặt sau → lật (như Blender); mặt TRƯỚC = trong nếp gấp vải → bẻ về mép + coi là vùng khuất
    if ( d < 0.0 ) { if ( gl_FrontFacing ) { gFold = smoothstep( 0.0, 0.12, -d ); N = normalize( N - V * ( d - 0.02 ) ); } else N = -N; } }
  vec3 Ld = normalize( uKeyDir );
  vec3 O = vObj;
  float protect = ( 1.0 - uFace * uProtect ) * uFx;
  // ---- light
  float cap = hCapture( N, vWP );
  float key = max( dot( N, Ld ), 0.0 ) * 1.27 + 0.05;
  float raw = mix( key, cap, uLightMode );
  float L0 = clamp( raw / 1.32 * uExposure, 0.0, 1.0 );
  // ---- brush
  vec2 bxy = hRot( O.xy * uBrScale, uBrAngle );
  vec3 bp = vec3( bxy.x / uBrStretch, bxy.y, O.z * uBrScale / uBrStretch );
  float br = hFbm( bp ), gapN = hFbm( bp * 1.7 + 11.0 );
  float edge = 1.0 - hSm( 0.0, 0.22, abs( L0 - uThr ) );
  float L = L0 + ( br - 0.5 ) * uBrBreak * 1.6 * edge * protect * uBrOn;
  float gaps = hSm( 0.56, 0.74, gapN ) * uBrGaps * protect * uBrOn;
  vec2 sxy = hRot( O.xy * uBrScale * 2.5, uBrAngle );
  float strokeN = hSm( 0.35, 0.65, hFbm( vec3( sxy.x, sxy.y / ( uBrStretch * 2.0 ), O.z * uBrScale * 2.5 ) + 5.0 ) );
  float strokeK = uBrTex * protect * uBrOn;
  // ---- zones
  float sh = 1.0 - hSm( uThr - uShSoft, uThr + uShSoft, L );
  float midHi = uThr + uMidSize;
  float mid = uMidOn * ( 1.0 - sh ) * ( 1.0 - hSm( midHi - uMidSoft - 0.001, midHi + uMidSoft + 0.001, L ) );
  float hi = uHiOn * ( 1.0 - sh ) * hSm( uHiThr - uHiSoft, uHiThr + uHiSoft, L );
  // ---- local colour
  vec3 local = uTexCol;
  if ( uHasTex > 0.5 ) local *= texture2D( uTex, vUv0 ).rgb;
  vec3 pp = vec3( O.x * uPigScale, O.y * uPigScale, O.z * uPigScale / uPigStretch );
  float n = hFbm( pp + 3.0 ) + ( hFbm( pp * 9.0 + 13.0 ) - 0.5 ) * 0.18;
  float pth = mix( 0.7, 0.36, uPigCov );
  float pm = hSm( pth - uPigSoft, pth + uPigSoft, n ) * hSm( 0.35, 0.55, hFbm( pp * 2.3 + 7.0 ) );
  float pick = hCell( pp * 0.9 ) * 3.999;
  vec3 pc = pick < 0.5 ? uPig1 : pick < 1.5 ? uPig2 : pick < 2.5 ? uPig3 : uPig4;
  float tg = uPigTgt < 0.5 ? 1.0 : uPigTgt < 1.5 ? 1.0 - sh : sh;
  local = mix( local, pc, pm * uPigAmt * tg * protect * uPigOn );
  // sợi tóc: cột quanh đầu (CROWN) hoặc theo UV
  float ang = atan( O.x, -O.y ) / 6.2831853;
  vec2 fl = uFlow < 0.5 ? vec2( ang, O.z ) : uFlow < 1.5 ? vec2( vUv0.x, vUv0.y * 2.0 ) : vec2( vUv0.y, vUv0.x * 2.0 );
  float wob = ( hFbm( vec3( fl.y * 3.0, fl.x * 7.0, 1.0 ) ) - 0.5 ) * 0.6;
  float u = wob * 3.0 + fl.x * uStDens * 6.0;
  float col_ = floor( u );
  float along = fl.y * uStDens * 3.0 / uStLen;
  float pk = hHash( col_, 3.0 );
  vec3 tint = local;
  tint = pk < 0.44 ? uPig2 : tint; tint = pk < 0.39 ? uPig3 : tint; tint = pk < 0.32 ? uPig4 : tint; tint = pk < 0.2 ? uPig1 : tint;
  float run = hSm( 0.47, 0.56, hFbm( vec3( col_ * 0.37, along * 1.2, 5.0 ) ) );
  float con = uStCon * uStOn;
  local = mix( local, mix( local, tint, 0.85 ), run * con * protect );
  local *= mix( 1.0, hHash( col_, 7.0 ) * 0.36 + 0.82, con );
  float lw = hHash( col_, 9.0 ) * 0.1 + 0.1;
  float edgeD = 1.0 - abs( fract( u ) - 0.5 ) * 2.0;
  float ln = 1.0 - hSm( 0.0, lw, edgeD );
  float keep = step( 0.3, hHash( col_, 5.0 ) ) * hSm( 0.45, 0.55, hFbm( vec3( col_ * 0.71, along, 9.0 ) ) );
  float sline = ln * keep * uStLines * protect * uStOn;
  // ---- zone colours
  vec3 c = local * uLitTint * uLitBright;
  vec3 midCol = local * uMidC * uLitBright;
  c = mix( c, midCol, mid * uMidAmt );
  vec3 shMul = local * uShC * 1.8;
  c = mix( c, mix( uShC, shMul, uShMul ), sh * uShAmt );
  c = mix( c, uHiC, hi * uHiAmt );
  float sv = ( strokeN - 0.5 ) * 0.6 + 0.5;
  c = mix( c, hSoftLight( c, vec3( sv ) ), strokeK );
  float deep = sh * hSm( 0.55, 0.85, strokeN ) * strokeK * 0.6;
  c = mix( c, c * uShC, deep );
  vec3 H = normalize( Ld + V );
  float ssz = 1.0 - uSpSize * 0.25;
  float spec = hSm( ssz - uSpSoft, ssz + uSpSoft, dot( N, H ) );
  c = mix( c, uSpC, spec * uSpAmt * uSpOn * ( 1.0 - sh ) );
  float ndv = dot( N, V ), facing = 1.0 - max( ndv, 0.0 );
  float rw = 1.0 - uRimW;
  // pháp tuyến quay LƯNG camera mà mặt vẫn thấy = trong nếp gấp, không phải mép hình → không viền sáng (khỏi vệt hồng ở nếp áo)
  float rim = hSm( rw - uRimS, rw + uRimS, facing ) * ( 1.0 - gFold );
  float aware = hSm( -0.15, 0.35, dot( N, Ld ) );
  rim *= mix( 1.0, aware, uRimAw );
  c = mix( c, uRimC * uRimTint, clamp( rim * uRimAmt * uRimOn * uRimBoost, 0.0, 1.0 ) );
  // dải bóng tóc (anisotropic: tiếp tuyến sợi = hướng lên)
  vec3 up = vec3( 0.0, 1.0, 0.0 );
  vec3 Tg = normalize( up - N * dot( N, up ) + 1e-5 );
  float aniso = 1.0 - abs( dot( Tg, H ) + uBandShift );
  float band = hSm( 1.0 - uBandW - 0.02, 1.0 - uBandW + 0.02, aniso );
  float dash = hSm( uBandBreak * 0.6 + 0.2, uBandBreak * 0.6 + 0.28, hFbm( vec3( O.x * uStDens * 0.5, O.y * uStDens * 0.5, O.z * 3.0 ) + 9.0 ) );
  float acc = hSm( 0.42, 0.58, hFbm( O * uStDens * 0.15 + 21.0 ) );
  float bandAmt = band * dash * uBandAmt * uBandOn * uStOn * ( 1.0 - sh * 0.85 );
  c = mix( c, mix( uBandC, uBandAcc, acc ), bandAmt );
  vec3 lineC = local * uShC * 0.45;
  c = mix( c, lineC, sline );
  c = mix( c, uPaperC, gaps * ( 1.0 - sh ) );
  // ---- pattern A
  float tgt = uPaTgt < 0.5 ? sh : uPaTgt < 1.5 ? mid : uPaTgt < 2.5 ? max( sh, mid ) : uPaTgt < 3.5 ? 1.0 - max( sh, mid ) : 1.0;
  float ink = pattern( 1.0 - L ) * uPaAmt * tgt * protect * uPaOn;
  c = mix( c, uPaC, ink );
  // ---- hạt giấy
  vec2 gs = vVP.xy / max( -vVP.z, 1e-4 );
  float grain = hFbm( vec3( gs * uGrainScale, 3.0 ) );
  c *= mix( 1.0, grain * 0.28 + 0.86, uGrain );
  if ( uShDbg > 0.5 ) c = vec3( hShadow( vWP, N ) );
  gl_FragColor = vec4( hGrade( max( c, 0.0 ) ), 1.0 );
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

export function nprMaterial(p, {tex = null, texCol = null, face = 0, name = 'HANA NPR'} = {}) {
  const g = k => p[k];
  const U = {
    uTex: {value: tex}, uHasTex: {value: tex ? 1 : 0}, uTexCol: {value: texCol ? linRaw(texCol) : new THREE.Color(1, 1, 1)},
    uFace: {value: face}, uLightMode: {value: en('light_mode', g('light_mode'), 1)}, uExposure: {value: num(g('light_exposure'), 1)},
    uLitBright: {value: num(g('lit_brightness'), 1.12)}, uLitTint: {value: lin(g('lit_tint'))},
    uShC: {value: lin(g('shadow_color'), [0.86, 0.62, 0.68])}, uThr: {value: num(g('shadow_size'), 0.36)}, uShSoft: {value: num(g('shadow_softness'), 0.015)},
    uShMul: {value: num(g('shadow_multiply'), 0.75)}, uShAmt: {value: num(g('shadow_amount'), 1)},
    uMidOn: {value: num(g('mid_enable'), 1)}, uMidSize: {value: num(g('mid_size'), 0.16)}, uMidSoft: {value: num(g('mid_softness'), 0.04)}, uMidAmt: {value: num(g('mid_amount'), 0.85)}, uMidC: {value: lin(g('mid_color'))},
    uHiOn: {value: num(g('hi_enable'), 1)}, uHiThr: {value: num(g('hi_size'), 0.9)}, uHiSoft: {value: num(g('hi_softness'), 0.03)}, uHiAmt: {value: num(g('hi_amount'), 0.35)}, uHiC: {value: lin(g('hi_color'))},
    uSpOn: {value: num(g('spec_enable'), 0)}, uSpSize: {value: num(g('spec_size'), 0.15)}, uSpSoft: {value: num(g('spec_softness'), 0.01)}, uSpAmt: {value: num(g('spec_amount'), 0.8)}, uSpC: {value: lin(g('spec_color'))},
    uRimOn: {value: num(g('rim_enable'), 0)}, uRimW: {value: num(g('rim_width'), 0.25)}, uRimS: {value: num(g('rim_softness'), 0.04)}, uRimAmt: {value: num(g('rim_amount'), 0.6)}, uRimAw: {value: num(g('rim_light_aware'), 0.5)}, uRimC: {value: lin(g('rim_color'))},
    uBrOn: {value: num(g('brush_enable'), 1)}, uBrScale: {value: num(g('brush_scale'), 5)}, uBrStretch: {value: Math.max(0.01, num(g('brush_stretch'), 3))}, uBrAngle: {value: num(g('brush_angle'), 60)},
    uBrBreak: {value: num(g('brush_breakup'), 0.12)}, uBrGaps: {value: num(g('brush_gaps'), 0)}, uBrTex: {value: num(g('brush_texture'), 0.05)},
    uStOn: {value: num(g('strand_enable'), 0)}, uStDens: {value: num(g('strand_density'), 40)}, uStLen: {value: Math.max(0.01, num(g('strand_length'), 12))}, uStCon: {value: num(g('strand_contrast'), 0.35)},
    uStLines: {value: num(g('strand_lines'), 0)}, uFlow: {value: en('hair_flow', g('hair_flow'), 0)},
    uBandOn: {value: num(g('band_enable'), 1)}, uBandW: {value: num(g('band_width'), 0.12)}, uBandShift: {value: num(g('band_shift'), 0)}, uBandBreak: {value: num(g('band_breakup'), 0.55)},
    uBandAmt: {value: num(g('band_amount'), 0.85)}, uBandC: {value: lin(g('band_color'))}, uBandAcc: {value: lin(g('band_color_2'))},
    uPigOn: {value: num(g('pig_enable'), 0)}, uPigAmt: {value: num(g('pig_amount'), 0.5)}, uPigScale: {value: num(g('pig_scale'), 4)}, uPigStretch: {value: Math.max(0.01, num(g('pig_stretch'), 4))},
    uPigSoft: {value: num(g('pig_softness'), 0.06)}, uPigCov: {value: num(g('pig_coverage'), 0.35)}, uPigTgt: {value: en('pig_target', g('pig_target'), 0)},
    uPig1: {value: lin(g('pig_color_1'))}, uPig2: {value: lin(g('pig_color_2'))}, uPig3: {value: lin(g('pig_color_3'))}, uPig4: {value: lin(g('pig_color_4'))},
    uPaOn: {value: num(g('pa_enable'), 0)}, uPaType: {value: en('pa_type', g('pa_type'), 0)}, uPaSpace: {value: en('pa_space', g('pa_space'), 1)}, uPaTgt: {value: en('pa_target', g('pa_target'), 0)},
    uPaAmt: {value: num(g('pa_amount'), 0.45)}, uPaDens: {value: num(g('pa_density'), 55)}, uPaThick: {value: num(g('pa_thickness'), 0.18)}, uPaRot: {value: num(g('pa_rotation'), 45)},
    uPaSoft: {value: num(g('pa_softness'), 0.1)}, uPaTone: {value: num(g('pa_tone'), 0.4)}, uPaJit: {value: num(g('pa_jitter'), 0.2)}, uPaC: {value: lin(g('pa_color'))},
    uProtect: {value: num(g('face_protect'), 0.9)}, uFx: {value: num(g('effect_strength'), 1)}, uGrain: {value: num(g('grain_amount'), 0.06)}, uGrainScale: {value: num(g('grain_scale'), 300) * 0.02},
    uPaperC: {value: lin(g('paper_color'))},
  };
  // tóc trên web: nhiễu pigment / sợi của GLSL dày hơn Noise Texture của Blender một chút → hạ nhẹ cho đúng như ảnh Material Preview
  const m = new THREE.ShaderMaterial({name, uniforms: {...SU, ...U}, vertexShader: VERT, fragmentShader: NPR_FRAG, side: THREE.DoubleSide});
  m.userData.npr = true;
  return m;
}

// ------------------------------------------------------------------ HANA Surface (Dynamic)
const SURF_FRAG = `
${NOISE}
${LIGHT}
uniform sampler2D uPig, uData; uniform float uHasPig, uHasData; uniform vec3 uBase;
uniform vec3 uMidC, uShadowC, uLightC, uHighC, uRimC; uniform vec3 uPal; uniform vec3 uPalC; uniform float uPalOn;
uniform float uThr, uSoft, uShape, uShStr, uHThr, uHSoft, uHStr, uTexSh, uTexHi, uCap, uK, uWrap, uRimI, uRimW, uRimS, uRimAw;
uniform float uHSunK, uHAmbK, uRimBoost; uniform vec3 uRimTint; uniform float uOpacity, uDbg, uAuto, uDataK;
varying vec3 vWN; varying vec3 vWP; varying vec3 vObj; varying vec3 vVP; varying vec3 vOrgV; varying vec2 vUv0; varying vec2 vHUv; varying vec3 vObjS;
void main() {
  vec3 V = normalize( cameraPosition - vWP ), N = normalize( vWN ); float gFold = 0.0;
  { float d = dot( N, V );   // pháp tuyến quay lưng camera: mặt sau → lật (như Blender); mặt TRƯỚC = trong nếp gấp vải → bẻ về mép + coi là vùng khuất
    if ( d < 0.0 ) { if ( gl_FrontFacing ) { gFold = smoothstep( 0.0, 0.12, -d ); N = normalize( N - V * ( d - 0.02 ) ); } else N = -N; } }
  vec3 Lk = normalize( uKeyDir );
  vec3 loc = uBase;
  if ( uHasPig > 0.5 ) loc = texture2D( uPig, vHUv ).rgb;
  vec3 hd = vec3( 0.5, 0.0, 0.0 );
  if ( uHasData > 0.5 ) hd = texture2D( uData, vHUv ).rgb;
  // bảng màu (preset rèm): xoay hue / bão hoà / sáng của pigment
  bool pal = uPal.x != 0.0 || uPal.y != 1.0 || uPal.z != 1.0;
  #define PAL(v) if ( pal ) { vec3 h_ = hRgb2hsv( v ); h_.x = fract( h_.x + uPal.x ); h_.y = clamp( h_.y * uPal.y, 0.0, 1.0 ); h_.z = min( h_.z * uPal.z, 1.0 ); v = hHsv2rgb( h_ ); }
  if ( uPalOn > 0.5 ) { float pl = dot( loc, vec3( 0.2126, 0.7152, 0.0722 ) ); loc = uPalC * clamp( 0.75 + ( pl - 0.06 ) * 4.0, 0.55, 1.35 ); } else { PAL( loc ) }
  float offset = ( hd.r - 0.5 ) * 2.0 * uDataK, convex = hd.g * uDataK;
  // tone: lambert (key) trộn capture các đèn studio — như hanaShade()
  float ndl = dot( N, Lk );
  float val = hCapture( N, vWP ) * uHSunK + uLAmb * uHAmbK * 0.0;
  float real = val / ( val + max( uK, 0.001 ) );
  float lam = clamp( ( ndl + uWrap ) / ( 1.0 + uWrap ), 0.0, 1.0 );
  float t = clamp( mix( lam, real, uCap ) + offset, 0.0, 1.0 );
  float stp = hSm( uThr - uSoft, uThr + uSoft, t ), cont = hSm( uThr - 0.35, uThr + 0.35, t );
  float lit = mix( cont, stp, uShape );
  lit *= 1.0 - gFold;
  // vùng sáng bóng (highlight) chỉ trên mặt hướng về camera: ở mặt nghiêng / mép nếp gấp nó thành vệt hồng-sáng như phát sáng
  float shadow = 1.0 - lit, high = hSm( uHThr - uHSoft, uHThr + uHSoft, t ) * lit * hSm( 0.22, 0.5, dot( N, V ) ) * hSm( 0.35, 0.65, lam ), lg = hSm( uThr, max( uHThr, uThr + 0.01 ), t );
  vec3 midC = uMidC, liC = uLightC, shC = uShadowC, hiC = uHighC;
  if ( uPalOn > 0.5 ) { midC = uPalC; liC = min( uPalC * 1.3 + 0.02, vec3( 1.0 ) ); shC = uPalC * 0.38; hiC = mix( uPalC, vec3( 1.0, 0.97, 0.92 ), 0.5 ); }
  vec3 z = mix( midC, liC, lg ); z = mix( z, shC, shadow * uShStr ); z = mix( z, hiC, high * uHStr );
  float term = 1.0 - abs( stp * 2.0 - 1.0 );
  vec3 zh = hRgb2hsv( z ); zh.y = clamp( zh.y * ( 1.0 + 0.2 * term ), 0.0, 1.0 );
  float ta = mix( mix( 1.0, uTexHi, high ), uTexSh, shadow );
  vec3 l = mix( midC, loc, ta );
  vec3 mh = hRgb2hsv( midC ), lh = hRgb2hsv( l );
  float dh = zh.x - mh.x; dh -= floor( dh + 0.5 );
  vec3 c = hHsv2rgb( vec3( fract( lh.x + dh ), clamp( lh.y + ( zh.y - mh.y ), 0.0, 1.0 ), lh.z * zh.z / max( mh.z, 0.0005 ) ) );
  c = mix( c, hiC, clamp( convex * lit, 0.0, 1.0 ) );
  float ndv = dot( N, V ), facing = 1.0 - max( ndv, 0.0 ), lo = 1.0 - uRimW;   // nếp gấp (normal quay lưng camera) → không viền sáng
  float rim = hSm( lo, lo + uRimS * uRimW, facing ) * ( 1.0 - gFold ) * mix( 1.0, hSm( -0.2, 0.8, dot( -V, Lk ) ), uRimAw );
  c += uRimC * uRimTint * rim * uRimI * uRimBoost;
  if ( uDbg > 0.5 ) c = uDbg < 1.5 ? loc : uDbg < 2.5 ? hd : uDbg < 3.5 ? vec3( t ) : N * 0.5 + 0.5;
  gl_FragColor = vec4( hGrade( max( c, 0.0 ) ), uOpacity );
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

export function hanaSurfaceMaterial(params, {pig = null, data = null, base = null, name = 'HANA'} = {}) {
  const p = params || {};
  const c = (k, d) => { const v = p[k]; return Array.isArray(v) ? linRaw(v) : new THREE.Color().fromArray(d); };   // hana_params_json: socket = scene-linear
  const U = {
    uPig: {value: pig}, uData: {value: data}, uHasPig: {value: pig ? 1 : 0}, uHasData: {value: data ? 1 : 0},
    uBase: {value: base ? linRaw(base) : c('Mid Color', [0.6, 0.6, 0.6])},
    uMidC: {value: c('Mid Color', [0.6, 0.6, 0.6])}, uShadowC: {value: c('Shadow Color', [0.15, 0.18, 0.22])}, uLightC: {value: c('Light Color', [0.8, 0.8, 0.8])},
    uHighC: {value: c('Highlight Color', [1, 1, 1])}, uRimC: {value: c('Rim Color', [0.9, 0.9, 0.9])},
    uPal: {value: new THREE.Vector3(0, 1, 1)}, uPalC: {value: new THREE.Color(1, 1, 1)}, uPalOn: {value: 0},
    uThr: {value: num(p.Threshold, 0.42)}, uSoft: {value: num(p.Softness, 0.12)}, uShape: {value: num(p['Light Response'], 0.7)},
    uShStr: {value: num(p['Shadow Strength'], 1)}, uHThr: {value: num(p['Highlight Threshold'], 0.66)}, uHSoft: {value: num(p['Highlight Softness'], 0.06)},
    uHStr: {value: num(p['Highlight Strength'], 0.85)}, uTexSh: {value: num(p['Texture In Shadow'], 0.55)}, uTexHi: {value: num(p['Texture In Light'], 0.6)},
    uCap: {value: num(p['Capture Mix'], 0.85)}, uK: {value: num(p['Capture Exposure'], 0.9)}, uWrap: {value: num(p.Wrap, 0.3)},
    uRimI: {value: num(p['Rim Intensity'], 0.25) * num(p['Rim Enable'], 1)}, uRimW: {value: num(p['Rim Width'], 0.3)}, uRimS: {value: num(p['Rim Softness'], 0.4)},
    uRimAw: {value: num(p['Rim Light Aware'], 0.6)}, uOpacity: {value: 1}, uDbg: {value: 0}, uDataK: {value: 1.0},
    uAuto: {value: 0},
  };
  const m = new THREE.ShaderMaterial({name, uniforms: {...SU, ...U}, vertexShader: VERT, fragmentShader: SURF_FRAG, defines: {HANA_UV: 1}, side: THREE.DoubleSide});   // Blender: không cull mặt sau
  m.userData.hana = true;
  return m;
}

// vật liệu đơn giản cho mắt / decal: màu texture + chút sáng theo capture (giữ đúng màu vẽ)
const FLAT_FRAG = `
${NOISE}
${LIGHT}
uniform sampler2D uTex; uniform float uHasTex; uniform vec3 uCol; uniform float uLitMix, uOpacity, uAlphaTest;
varying vec3 vWN; varying vec3 vWP; varying vec3 vObj; varying vec3 vVP; varying vec3 vOrgV; varying vec2 vUv0; varying vec2 vHUv; varying vec3 vObjS;
void main() {
  vec4 t = uHasTex > 0.5 ? texture2D( uTex, vUv0 ) : vec4( 1.0 );
  if ( t.a < uAlphaTest ) discard;
  vec3 N = normalize( vWN ); if ( dot( N, cameraPosition - vWP ) < 0.0 ) N = -N;   // như Blender: pháp tuyến luôn quay về phía camera (mesh có normal ngược vẫn sáng đúng)
  float k = clamp( hCapture( N, vWP ) / 1.32, 0.0, 1.0 );
  vec3 c = t.rgb * uCol * mix( 1.0, 0.72 + 0.34 * k, uLitMix );
  gl_FragColor = vec4( hGrade( c ), t.a * uOpacity );
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;
export function flatMaterial({tex = null, color = [1, 1, 1], litMix = 0.5, alphaTest = 0, transparent = false, name = 'flat'} = {}) {
  const m = new THREE.ShaderMaterial({name, uniforms: {...SU, uTex: {value: tex}, uHasTex: {value: tex ? 1 : 0}, uCol: {value: new THREE.Color(color[0], color[1], color[2])},
    uLitMix: {value: litMix}, uOpacity: {value: 1}, uAlphaTest: {value: alphaTest}}, vertexShader: VERT, fragmentShader: FLAT_FRAG, transparent, side: THREE.DoubleSide});
  return m;
}

// ------------------------------------------------------------------ HANA NPR: graph Blender dịch nguyên văn (npr-graphs.js)
// đèn của scene (Blender, toạ độ Z lên) — lấy từ HANA_GRAPH_REPORT: Spot 14481.5 W, Point 250 W

// Gộp: mọi vật liệu cùng group dùng CHUNG 1 chương trình shader (prelude từng vật liệu nằm sau nhánh uMat, ảnh riêng → slot uS0..)
// → chỉ vài chương trình phải biên dịch thay vì ~30.
const GROUP_INFO = {};
function groupInfo(g) {
  if (GROUP_INFO[g]) return GROUP_INFO[g];
  const grp = BL_GROUPS[g], mats = Object.keys(BL_MATS).filter(k => BL_MATS[k].group === g);
  const shared = new Set(), slotOf = {}; let nS = 0;
  const branches = mats.map((k, i) => {
    const d = BL_MATS[k]; let pre = d.prelude || ''; const map = [];
    for (const [u, img] of d.images) {
      if (grp.src.includes(u)) { shared.add(u); continue; }
      const sl = 'uS' + map.length; map.push([u, img, sl]);
      pre = pre.replace(new RegExp('\\b' + u + '\\b', 'g'), sl);
    }
    nS = Math.max(nS, map.length); slotOf[k] = {idx: i, map};
    return (i ? ' else ' : '  ') + 'if ( uMat == ' + i + ' ) {\n' + pre + '\n  }';
  });
  return (GROUP_INFO[g] = {prelude: branches.join(''), shared: [...shared], nS, slotOf});
}
const f6 = x => (Number.isFinite(+x) ? (+x).toPrecision(7) : '0.0').replace(/^(-?\d+)$/, '$1.0');
const GRAPH_FRAG = (def, samplers, opt = null) => {
  const lite = opt && opt.lite;
  const grp = lite ? null : def.group ? BL_GROUPS[def.group] : null, N = grp ? grp.n : 1, gi = grp ? groupInfo(def.group) : null;
  const bake = !!(opt && opt.bake && grp);
  if (gi && !bake) samplers = [...gi.shared, ...Array.from({length: gi.nS}, (_, i) => 'uS' + i)];
  // bản "nướng": thông số graph thành hằng (trình biên dịch gập hằng + bỏ nhánh tắt), chỉ nhánh của chính vật liệu — cùng kết quả, nhẹ hơn nhiều
  const vals = bake ? def.values.map((v, i) => (opt.zero && opt.zero.includes(i)) ? [0, 0, 0, 0] : v) : null;
  const giDecl = !grp ? '' : bake ? 'const vec4 cGI[' + N + '] = vec4[' + N + '](' + vals.map(v => 'vec4(' + v.map(f6).join(',') + ')').join(',') + '); vec4 bGI[' + N + '];'
    : 'uniform vec4 uGI[' + N + ']; vec4 bGI[' + N + ']; uniform int uMat;';
  const giInit = !grp ? '' : bake ? 'bGI = cGI;\n' + (def.prelude || '') : 'for ( int i = 0; i < ' + N + '; i++ ) bGI[ i ] = uGI[ i ];\n' + gi.prelude;
  return `${opt && opt.outdoor ? '#define HANA_OUT' : ''}
${BL_LIB}
${NOISE}
${LIGHT}
uniform mat4 uModel; uniform float uObjRand, uNoGrade; uniform sampler2D uAOTex; uniform float uAOOn; uniform vec2 uRes;
#ifdef HANA_TINT
uniform vec4 uTint; uniform float uTintK;   // rgb = màu đích (tuyến tính), w = độ sáng màu tấm gốc
// rèm toon: 3 vùng (tối / trung / sáng) + bóng vải (satin / lụa: dải sáng dọc nếp, nhung: viền sáng) + kim tuyến lấp lánh
uniform vec3 uFabShC, uFabHiC, uFabSheenC, uFabStarC; uniform vec4 uFabT, uFabS, uFabX; uniform float uFabGlitScale;   // uFabX: trần sáng, mật độ sao, cỡ sao, ô sao / m
float fStar5( vec2 p, float r, float rf ) {   // SDF ngôi sao 5 cánh (iq)
  const vec2 k1 = vec2( 0.809016994375, -0.587785252292 ), k2 = vec2( -k1.x, k1.y );
  p.x = abs( p.x ); p -= 2.0 * max( dot( k1, p ), 0.0 ) * k1; p -= 2.0 * max( dot( k2, p ), 0.0 ) * k2; p.x = abs( p.x ); p.y -= r;
  vec2 ba = rf * vec2( -k1.y, k1.x ) - vec2( 0.0, 1.0 ); float h = clamp( dot( p, ba ) / dot( ba, ba ), 0.0, r );
  return length( p - ba * h ) * sign( p.y * ba.x - p.x * ba.y ); }
float fHash( vec3 p ) { p = fract( p * vec3( 443.897, 441.423, 437.195 ) ); p += dot( p, p.yzx + 19.19 ); return fract( ( p.x + p.y ) * p.z ); }
vec3 fHash3( vec3 p ) { return vec3( fHash( p ), fHash( p + 17.3 ), fHash( p + 41.7 ) ); }
#endif
// Ambient Occlusion node của EEVEE ≈ AO màn hình (studio tính trước mỗi khung hình)
float bAO() { return uAOOn > 0.5 ? texture( uAOTex, gl_FragCoord.xy / uRes ).r : 1.0; }
${giDecl}
${samplers.map(s => 'uniform sampler2D ' + s + ';').join('\n')}
varying vec3 vWN; varying vec3 vWP; varying vec3 vObj; varying vec3 vVP; varying vec3 vOrgV; varying vec2 vUv0; varying vec2 vHUv; varying vec3 vObjS;
vec3 toB( vec3 v ) { return vec3( v.x, -v.z, v.y ); }
vec3 bObjToWorldP( vec3 p ) { return bO2W * p + bObjLoc; }
vec3 bWorldToObjP( vec3 p ) { return bW2O * ( p - bObjLoc ); }
vec3 bWorldToCamP( vec3 p ) { return bW2C * ( p - toB( cameraPosition ) ); }
// Shader to RGB của Diffuse (EEVEE) với 2 đèn của scene — N theo Blender
float bCapture( vec3 N ) { return bBW( hCaptureB( vec3( N.x, N.z, -N.y ), vWP ) ); }
float gFold = 0.0;   // 0..1: điểm ảnh nằm trong nếp gấp (xem đầu main)
#ifdef HANA_ANIME
uniform float uAK, uAFace, uAThrAdd; uniform vec3 uAHead;
#endif
${lite ? 'varying vec2 vBk;\n' + lite.fn : grp ? grp.src : def.inline.replace('BLFN', 'BLG_I')}
void main() {
  #ifdef ROLL_AXIS
  // giấy cuộn: phần phẳng (mặt trước) do shader video vẽ → bỏ NGAY đầu shader (không chạy graph cho cả tờ giấy full màn hình)
  if ( gl_FrontFacing && abs( vObjS[ ROLL_AXIS ] - ROLL_C ) < ROLL_EPS ) discard;
  #endif
  vec3 Nw = normalize( vWN );
  { // mặt TRƯỚC nhưng pháp tuyến quay lưng camera = trong nếp gấp vải (không phải mặt sau): không lật gương (lật làm nếp sáng như
    // được chiếu → vệt hồng / sáng giữa vùng tối) mà bẻ pháp tuyến về mép nhìn thấy + đánh dấu gFold để ramp coi là vùng khuất
    vec3 Vv = normalize( cameraPosition - vWP ); float d = dot( Nw, Vv );
    if ( d < 0.0 ) { if ( gl_FrontFacing ) { gFold = smoothstep( 0.0, 0.12, -d ); Nw = normalize( Nw - Vv * ( d - 0.02 ) ); } else Nw = -Nw; }
  }
  #ifdef HANA_LITE
  gShN = Nw;
  #endif
  bN = toB( Nw ); bP = toB( vWP ); bI = normalize( toB( cameraPosition ) - bP );
  bO = vObj; bUV = vec3( vUv0.x, 1.0 - vUv0.y, 0.0 ); bCam = vVP;
  mat3 C = mat3( 1.0, 0.0, 0.0, 0.0, 0.0, 1.0, 0.0, -1.0, 0.0 ); mat3 Ci = transpose( C );
  bO2W = C * mat3( uModel ) * Ci; bW2O = inverse( bO2W );
  bW2C = mat3( viewMatrix ) * Ci; bC2W = transpose( bW2C );
  bObjLoc = toB( uModel[ 3 ].xyz ); bObjRand = uObjRand; bBack = gl_FrontFacing ? 0.0 : 1.0;
  vec3 dp1 = dFdx( vWP ), dp2 = dFdy( vWP ); vec2 du1 = dFdx( bUV.xy ), du2 = dFdy( bUV.xy );
  bT = normalize( toB( dp1 * du2.y - dp2 * du1.y ) + 1e-6 );
  ${lite ? 'vec4 r = BLG_LITE();' : grp ? giInit + '\n  vec4 r = BLG_' + def.group + '();' : 'vec4 r = BLG_I();'}
  #ifndef NO_CLIP
  if ( r.a < 0.5 ) discard;
  #endif
  vec3 rc = max( r.rgb, 0.0 );
  #ifdef HANA_ANIME
  { // khối sáng-tối kiểu anime: đèn chính chéo trên-bên, ranh giới gọn (ramp), bóng đổ của tóc / cằm, vùng tối ngả màu (không đen)
    vec3 Na = normalize( mix( Nw, normalize( vWP - uAHead ), uAFace ) );   // mặt: pháp tuyến cầu quanh đầu → mảng tối sạch như vẽ tay
    float ndl = dot( Na, normalize( uAKey.xyz ) );
    float L0 = hLum( rc ), wh = smoothstep( 0.4, 0.9, L0 );   // vật liệu trắng / rất sáng (lông, râu, cổ áo): vùng sáng giữ trắng nguyên, chỉ thêm mảng tối rõ hơn (tăng tương phản sáng-tối)
    float th = uAThr.x + uAThrAdd + 0.22 * wh; float lit = smoothstep( th - uAThr.y, th + uAThr.y, ndl );
    lit *= mix( 1.0, smoothstep( 0.3, 0.7, hShadowC( vWP, Nw ) ), uACast );
    lit *= 1.0 - gFold;   // trong nếp gấp: vùng khuất
    vec3 sc = rc * uAShTint; float sl = hLum( sc ); sc = max( mix( vec3( sl ), sc, uASat ), 0.0 );
    rc = mix( mix( rc, sc, min( 1.0, uAK * uAKey.w * mix( 1.0, 1.9, wh ) ) ), rc, lit );   // vùng tối trên đồ trắng rõ hơn
  }
  #endif
  #ifdef HANA_TINT
  { // rèm toon: độ sáng tấm gốc (nếp, nét cọ, bóng đèn) → ramp 3 vùng của màu chọn; vùng tối ngả màu (không xám đen)
    float t = dot( rc, vec3( 0.2126, 0.7152, 0.0722 ) ) / max( 1e-4, uTint.w );   // ≈ 1 ở vùng trung tính
    t = 1.0 + ( t - 1.0 ) / ( 1.0 + abs( t - 1.0 ) * 0.9 ) * 0.85;   // nén tương phản: có khối nhưng không gắt, không cháy trắng (rèm không tranh chủ thể)
    float sh = 1.0 - smoothstep( uFabT.x - uFabT.z, uFabT.x + uFabT.z, t ), hi = smoothstep( uFabT.y - uFabT.z, uFabT.y + uFabT.z, t );
    vec3 toon = mix( mix( uTint.rgb, uFabShC, sh ), uFabHiC, hi );
    vec3 c = toon * mix( 1.0, clamp( t, 0.35, 1.9 ), uFabT.w );   // giữ một phần nét vẽ / nếp của tấm gốc
    vec3 V = normalize( cameraPosition - vWP ), Lk = normalize( uKeyDir );
    vec3 Tv = normalize( vec3( 0.0, 1.0, 0.0 ) - Nw * Nw.y + 1e-5 ), H = normalize( Lk + V );
    float th = dot( Tv, H ), lam = smoothstep( -0.1, 0.4, dot( Nw, Lk ) );
    float aniso = pow( sqrt( max( 0.0, 1.0 - th * th ) ), uFabS.y ) * lam;           // satin / lụa: dải sáng chạy dọc nếp
    aniso = mix( aniso, smoothstep( 0.45, 0.6, aniso ), 0.5 );                         // nửa toon: mép dải sáng gọn
    float velvet = pow( 1.0 - max( 0.0, dot( Nw, V ) ), 2.5 ) * ( 0.4 + 0.6 * lam ); // nhung: viền sáng ở nếp nghiêng
    c += uFabSheenC * ( uFabS.x * aniso + uFabS.z * velvet ) * ( 1.0 - 0.6 * sh ) * 0.6;
    c = min( c, uTint.rgb * uFabX.x + 0.04 );   // trần sáng theo màu vải: không bệt trắng (vải đậm bóng: trần cao hơn cho vệt bóng nhung)
    if ( uFabX.y > 0.0 ) {   // in sao bạc trên vải (theo mặt phẳng rèm lúc nghỉ → bám theo nếp)
      vec2 q = vec2( vObj.x, vObj.z ) * uFabX.w, ce = floor( q ), fq = fract( q );
      float st = 0.0, aa = fwidth( q.x ) * 1.5;
      for ( int j = -1; j <= 1; j++ ) for ( int i = -1; i <= 1; i++ ) {
        vec2 cc = ce + vec2( i, j ); vec3 r = fHash3( vec3( cc, 7.0 ) );
        if ( r.x > uFabX.y ) continue;
        float sz = uFabX.z * mix( 0.35, 1.0, r.y * r.y ), a = r.z * 1.2566;
        vec2 o = fq - vec2( i, j ) - ( 0.2 + 0.6 * fHash3( vec3( cc, 11.0 ) ).xy );
        o = mat2( cos( a ), -sin( a ), sin( a ), cos( a ) ) * o;
        st = max( st, 1.0 - smoothstep( -aa, aa, fStar5( o, sz, 0.45 ) ) );
      }
      vec3 stc = uFabStarC * ( 0.65 + 0.35 * lam ) + uFabSheenC * pow( max( 0.0, dot( Nw, H ) ), 16.0 ) * 0.8;   // sao bạc, lóe nhẹ khi bắt sáng
      c = mix( c, stc, st );
    }
    if ( uFabS.w > 0.0 ) {   // kim tuyến: hạt nhỏ cố định trên vải, mỗi hạt có mặt phản xạ riêng → lóe khi hướng đúng + nhấp nháy chậm
      vec3 p = vObj * uFabGlitScale, cell = floor( p ), f = fract( p ) - 0.5;
      vec3 r = fHash3( cell ); float on = step( 1.0 - 0.35 * uFabS.w, r.x );
      vec3 fn = normalize( Nw + ( fHash3( cell + 3.1 ) - 0.5 ) * 1.4 );
      float flash = pow( max( 0.0, dot( fn, H ) ), 40.0 ) + 0.35 * pow( max( 0.0, sin( uTime * ( 1.5 + 2.5 * r.y ) + r.z * 6.283 ) ), 12.0 );
      float d = length( f - ( fHash3( cell + 7.7 ) - 0.5 ) * 0.5 );
      c += vec3( 1.0, 0.97, 0.9 ) * on * flash * smoothstep( 0.22, 0.0, d ) * 2.2 * uFabS.w;
    }
    rc = mix( rc, c, uTintK );
  }
  #endif
  gl_FragColor = vec4( uNoGrade > 0.5 ? rc : hGrade( rc ), 1.0 );   // grade chỉ cho nhân vật (set: uNoGrade = 1)
  #ifdef HANA_OUT
  if ( uFur > 0.5 && uFuE.w > 0.0 ) {   // lông / râu / vải trắng ăn ánh sáng như da và đồ (chủ dự án, 25/12): cùng nguồn sáng, cùng ranh bóng của nhân vật; mép mềm theo vải, nếp gấp tối thêm. uFuE.w = 0 → bản cũ
    vec3 c = max( gl_FragColor.rgb, vec3( 0.0 ) ); float m = max( c.r, max( c.g, c.b ) ); if ( m > 0.62 ) c *= ( 0.62 + 0.30 * ( 1.0 - exp( -( m - 0.62 ) / 0.45 ) ) ) / m;
    float fv = bBW( hCaptureB( Nw, vWP ) ) + dot( Nw, uFuB ), fw = max( uFuE.w * 3.0, 0.02 ), fa = smoothstep( uFuE.x - fw, uFuE.x + fw, fv ), fb = smoothstep( uFuE.y - fw, uFuE.y + fw * 1.6, fv ), fc = smoothstep( uFuE.y, uFuE.z + fw * 2.0, fv );
    gl_FragColor.rgb = c * mix( uFuD, mix( uFuM, mix( vec3( 0.92 ), vec3( 1.06 ), fc ) * uFuH, fb ), fa );
  }
  if ( uOExpo.x < 0.999 ) {   // ánh sáng quay phim (chỉ chuyến xe Noel; mặc định uOExpo = 1 → bỏ qua, y như cũ): vai sáng mềm cho vải trắng, khối sáng–tối theo đèn chính, viền trời
    vec3 c = max( gl_FragColor.rgb, vec3( 0.0 ) ); if ( uORHair > 0.0 ) { float hx = max( c.r, max( c.g, c.b ) ), hn = min( c.r, min( c.g, c.b ) ), hs = smoothstep( 0.30, 0.62, ( hx - hn ) / max( hx, 1e-4 ) ) * uORHair; c = mix( c, vec3( 1.06, 0.97, 0.90 ) * ( 0.30 * hx + 0.30 * hn ), hs ); }   // tóc đen: vệt loáng theo khối, bỏ sọc cam bão hoà (chỉ khi quay cảnh Secret Santa; mặc định 0)
    float m = max( c.r, max( c.g, c.b ) ); if ( m > 0.55 ) c *= ( 0.55 + 0.38 * ( 1.0 - exp( -( m - 0.55 ) / 0.42 ) ) ) / m;
    vec3 Vr = normalize( cameraPosition - vWP ); float nl = dot( Nw, uORKey.xyz ), lk = smoothstep( -0.28, 0.62, nl ); c *= mix( vec3( 1.0 ), mix( uORShC, uORKeyC, lk ), uORKey.w );
    float fr = pow( 1.0 - max( dot( Nw, Vr ), 0.0 ), 2.4 ) * smoothstep( -0.15, 0.55, dot( Nw, uORRim.xyz ) ); c += uORRimC * uORRim.w * fr * ( 0.16 + 0.9 * c );
    gl_FragColor.rgb = c * uOExpo;
  } else if ( uFur > 0.5 && uFuE.w <= 0.0 ) {   // chơi thường, CHỈ lông / râu trắng: bóng xanh bạc và midtone giữ NGUYÊN như bản gốc (chủ dự án, 25/12); chỉ ghìm phần sáng nhất (> 0,82) để quầng chói còn nhẹ, không nhoè
    vec3 c = max( gl_FragColor.rgb, vec3( 0.0 ) ); float m = max( c.r, max( c.g, c.b ) );
    if ( m > 0.82 ) c *= ( 0.82 + 0.40 * ( 1.0 - exp( -( m - 0.82 ) / 0.40 ) ) ) / m; gl_FragColor.rgb = c;
  }
  #endif
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;
};
// vật liệu chạy nguyên graph shader của Blender (HANA_Surface / HANA_NPR_Surface …) — tên vật liệu như trong .blend
// opt (ngoài map): {bake: true, outdoor: true, shared: bộ uniform dùng chung của game thay cho SU, zero: [ô uGI tắt]}
export function graphMaterial(matName, texByImage = {}, opt = null) {
  const def = BL_MATS[matName]; if (!def) return null;
  if (opt && opt.bake && def.group) {
    const U = {uModel: {value: new THREE.Matrix4()}, uObjRand: {value: 0}, uNoGrade: {value: 0}};
    const samplers = [...new Set(def.images.map(([u]) => u))];
    def.images.forEach(([u, img]) => { U[u] = {value: texByImage[img] || null}; });
    const m = new THREE.ShaderMaterial({name: matName, uniforms: {...(opt.shared || SU), ...U}, vertexShader: VERT, fragmentShader: GRAPH_FRAG(def, samplers, opt), side: THREE.DoubleSide});
    m.userData.graph = true; return m;
  }
  const U = {uModel: {value: new THREE.Matrix4()}, uObjRand: {value: 0}, uNoGrade: {value: 0}};
  const samplers = def.images.map(([u]) => u);
  if (def.group) {
    const gi = groupInfo(def.group), me = gi.slotOf[matName];
    U.uMat = {value: me.idx};
    for (const u of gi.shared) { const im = def.images.find(x => x[0] === u); U[u] = {value: im ? texByImage[im[1]] || null : null}; }
    for (let i = 0; i < gi.nS; i++) U['uS' + i] = {value: null};
    for (const [, img, sl] of me.map) U[sl].value = texByImage[img] || null;
  } else def.images.forEach(([u, img]) => { U[u] = {value: texByImage[img] || null}; });
  if (def.group) U.uGI = {value: def.values.map(v => new THREE.Vector4(v[0], v[1], v[2], v[3]))};
  const m = new THREE.ShaderMaterial({name: matName, uniforms: {...SU, ...U}, vertexShader: VERT, fragmentShader: GRAPH_FRAG(def, samplers), side: THREE.DoubleSide});
  m.userData.graph = true;
  return m;
}

// morph target nén int16/int8 (tools/hana-bake/quant.py): nhân lại biên độ từng target (extras.morphScale của mesh) → Float32 như cũ
export function dequantMorphs(root) {
  const done = new WeakSet();
  root.traverse(o => {
    const ms = o.isMesh && o.userData.morphScale; if (!ms || !o.geometry.morphAttributes) return;
    const sib = o.parent ? o.parent.children.filter(c => c.isMesh && c.userData.morphScale === ms) : [o];
    const e = ms[Math.max(0, sib.indexOf(o))] || ms[0];
    for (const [key, sc] of [['position', e.p], ['normal', e.n]]) {
      const arr = o.geometry.morphAttributes[key]; if (!arr) continue;
      arr.forEach((a, i) => {
        if (!a || !a.normalized || done.has(a)) return;
        const k = sc[i] || 1, src = a.array, d = a.array.constructor === Int8Array ? 127 : 32767, f = new Float32Array(src.length);
        for (let j = 0; j < src.length; j++) f[j] = Math.max(src[j] / d, -1) * k;
        const b = new THREE.BufferAttribute(f, a.itemSize); b.name = a.name; done.add(b); arr[i] = b;
      });
    }
  });
}

// HANA "lite": graph đã nướng (tools/hana-bake) — phần tĩnh (pigment, nét cọ, mảng màu theo vị trí rest / UV) đọc từ texture,
// phần động (capture ánh sáng, rim, gloss, AO, bóng đổ, hạt giấy màn hình) chạy y nguyên graph → cùng hình, nhẹ hơn hàng chục lần
export function liteMaterial(matName, lite, texByImage = {}, bkTex = [], opt = {}) {
  const U = {uModel: {value: new THREE.Matrix4()}, uObjRand: {value: 0}, uNoGrade: {value: 0}};
  const samplers = [...new Set([...lite.images.map(([u]) => u), ...lite.samplers])];
  lite.images.forEach(([u, img]) => { U[u] = {value: texByImage[img] || null}; });
  lite.samplers.forEach((u, i) => { U[u] = {value: bkTex[i] || null}; });
  const m = new THREE.ShaderMaterial({name: matName, uniforms: {...(opt.shared || SU), ...U}, vertexShader: VERT, fragmentShader: GRAPH_FRAG({images: lite.images}, samplers, {...opt, lite}),
    defines: {HANA_LITE: 1}, side: THREE.DoubleSide});
  m.userData.graph = true; m.userData.lite = true; return m;
}

// bảng gradient Perlin 32³ (hash lookup3 của Blender) sinh trên GPU 1 lần lúc tải
export function makeNoise3D(renderer, holder = SU) {
  const N = 32, rt = new THREE.WebGL3DRenderTarget(N, N, N, {depthBuffer: false});
  const tx = rt.texture; tx.minFilter = tx.magFilter = THREE.NearestFilter; tx.generateMipmaps = false;
  const mat = new THREE.ShaderMaterial({uniforms: {uLayer: {value: 0}, uLZ: {value: 0}, uNoise3D: {value: null}, uHash3D: {value: null}},
    vertexShader: 'void main(){ gl_Position = vec4( position.xy, 0.0, 1.0 ); }',
    fragmentShader: BL_LIB + '\nuniform float uLayer;\nvoid main(){ uvec3 c = uvec3( uint( gl_FragCoord.x ), uint( gl_FragCoord.y ), uint( uLayer ) ); gl_FragColor = vec4( bGradV( bHash3( c.x, c.y, c.z ) ) * 0.5 + 0.5, 1.0 ); }',
    depthTest: false, depthWrite: false});
  const sc = new THREE.Scene(), cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  sc.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat));
  const prev = renderer.getRenderTarget();
  for (let z = 0; z < N; z++) { mat.uniforms.uLayer.value = z; renderer.setRenderTarget(rt, z); renderer.render(sc, cam); }
  // bảng hash ô Voronoi (HalfFloat, 3 kênh)
  const rh = new THREE.WebGL3DRenderTarget(N, N, N, {depthBuffer: false, type: THREE.HalfFloatType});
  const th = rh.texture; th.minFilter = th.magFilter = THREE.NearestFilter; th.generateMipmaps = false;
  mat.fragmentShader = BL_LIB + '\nuniform float uLayer;\nvoid main(){ gl_FragColor = vec4( bHashV3V3( vec3( floor( gl_FragCoord.x ), floor( gl_FragCoord.y ), uLayer ) ), 1.0 ); }'; mat.needsUpdate = true;
  for (let z = 0; z < N; z++) { mat.uniforms.uLayer.value = z; renderer.setRenderTarget(rh, z); renderer.render(sc, cam); }
  renderer.setRenderTarget(prev); mat.dispose();
  holder.uNoise3D.value = tx; holder.uHash3D.value = th;
  return tx;
}

// ---- DQ skinning kiểu Blender (Preserve Volume): dựng texture DQ cho 1 skeleton (gọi sau skeleton.update mỗi khung nhân vật)
const _m = new THREE.Matrix4(), _base = new THREE.Matrix4(), _rs = new THREE.Matrix4(), _r = new THREE.Matrix4(), _ri = new THREE.Matrix4(), _S = new THREE.Matrix4(), _sc = new THREE.Matrix4(), _R = new THREE.Matrix4();
const _x = new THREE.Vector3(), _y = new THREE.Vector3(), _z = new THREE.Vector3(), _t = new THREE.Vector3(), _q = new THREE.Quaternion(), _s3 = new THREE.Vector3();
export function dqTexture(sk) {
  const n = sk.bones.length;
  if (!sk.userData) sk.userData = {};
  let D = sk.userData.dq;
  if (!D) {
    const data = new Float32Array(6 * n * 4), tex = new THREE.DataTexture(data, 6, n, THREE.RGBAFormat, THREE.FloatType);
    tex.minFilter = tex.magFilter = THREE.NearestFilter; tex.generateMipmaps = false;
    D = sk.userData.dq = {data, tex, base: sk.boneInverses.map(m => m.clone().invert())};
  }
  const out = D.data, bm = sk.boneMatrices;
  for (let i = 0; i < n; i++) {
    _m.fromArray(bm, i * 16);                         // mat = pose × rest⁻¹ (không gian world lúc bind)
    const base = D.base[i], binv = sk.boneInverses[i];
    _rs.multiplyMatrices(_m, base);                   // baseRS
    _rs.extractBasis(_x, _y, _z);
    const sx = _x.length(), sy = _y.length(), sz = _z.length(), det = _m.determinant();
    const o = i * 24;
    let sw = 0;
    if (det < 0 || (sx - 1) ** 2 + (sy - 1) ** 2 + (sz - 1) ** 2 > 1e-8) {
      // tách R / S; trực giao hoá quanh trục Y (trục xương) như Blender — tránh lật với xương bị kéo giãn
      _y.normalize(); _z.crossVectors(_x, _y).normalize(); _x.crossVectors(_y, _z).normalize();
      _r.makeBasis(_x, _y, _z); _t.setFromMatrixPosition(_rs); _r.setPosition(_t);      // baseR
      _R.multiplyMatrices(_r, binv);                                                       // R = baseR · baseinv
      _ri.copy(_r).invert(); _S.multiplyMatrices(_ri, _rs);                                // S = baseR⁻¹ · baseRS
      _sc.multiplyMatrices(base, _S).multiply(binv);                                       // scale = basemat · S · baseinv
      sw = 1;
    } else { _R.copy(_m); _sc.identity(); }
    _R.decompose(_t, _q, _s3);
    out[o] = _q.x; out[o + 1] = _q.y; out[o + 2] = _q.z; out[o + 3] = _q.w;
    const tx = _t.x, ty = _t.y, tz = _t.z, qx = _q.x, qy = _q.y, qz = _q.z, qw = _q.w;
    out[o + 4] = 0.5 * (tx * qw + ty * qz - tz * qy); out[o + 5] = 0.5 * (-tx * qz + ty * qw + tz * qx); out[o + 6] = 0.5 * (tx * qy - ty * qx + tz * qw); out[o + 7] = -0.5 * (tx * qx + ty * qy + tz * qz);
    const e = _sc.elements;   // hàng 0..2 của ma trận 4×4 (column-major)
    for (let r = 0; r < 3; r++) { out[o + 8 + r * 4] = e[r]; out[o + 9 + r * 4] = e[4 + r]; out[o + 10 + r * 4] = e[8 + r]; out[o + 11 + r * 4] = e[12 + r]; }
    out[o + 20] = sw;
  }
  D.tex.needsUpdate = true;
  return D.tex;
}

// ---- Pháp tuyến sau biến dạng, như Blender: Blender TÍNH LẠI normal từ lưới đã biến dạng (shape key + Armature),
// glTF/three chỉ cộng delta normal của shape key rồi xoay theo xương → ở chỗ biến dạng mạnh (cape gập, nhiều xương DQ trộn)
// normal lệch hẳn, ramp toon cắt thành mảng xám răng cưa. Ở đây: dựng lại vị trí đỉnh y hệt shader (morph + DQ),
// normal theo góc góc-mặt (như Blender), gộp đỉnh tách seam UV (cùng chỗ, cùng normal gốc) và giữ nguyên cạnh sharp.
const _dn = []; export const _dnList = _dn;
// limit=true (vải: áo, áo choàng, váy…): pháp tuyến lấy từ MẶT GIỚI HẠN Subdivision (Loop) của lưới đã biến dạng — mỗi đỉnh được
// thay bằng vị trí giới hạn (mask Loop: (1−kχ)v + χΣ hàng xóm; biên: ⅔v + ⅙(b₁+b₂)) rồi mới tính normal theo góc như cũ.
// Vị trí đỉnh vẽ ra KHÔNG đổi (không thêm đỉnh, không rách) — chỉ bóng mượt như bật Subdivision trong Blender.
export function setupDeformNormals(o, K = 4, limit = false) {
  const g = o.geometry, P = g.attributes.position, N = g.attributes.normal, n = P.count;
  if (!N || !g.attributes.skinIndex) return false;
  const base = new Float32Array(n * 3), nb = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { base[i * 3] = P.getX(i); base[i * 3 + 1] = P.getY(i); base[i * 3 + 2] = P.getZ(i); nb[i * 3] = N.getX(i); nb[i * 3 + 1] = N.getY(i); nb[i * 3 + 2] = N.getZ(i); }
  const idx = g.index ? Uint32Array.from(g.index.array) : Uint32Array.from({length: n}, (_, i) => i);
  // nhóm hàn: cùng vị trí + normal gốc gần như trùng (seam UV) — normal khác hẳn = cạnh sharp → giữ tách
  const grp = new Int32Array(n), map = new Map();
  for (let i = 0; i < n; i++) {
    const k = Math.round(base[i * 3] * 1e5) + ',' + Math.round(base[i * 3 + 1] * 1e5) + ',' + Math.round(base[i * 3 + 2] * 1e5);
    let L = map.get(k); if (!L) map.set(k, L = []);
    let gi = -1;
    for (const j of L) if (nb[i * 3] * nb[j * 3] + nb[i * 3 + 1] * nb[j * 3 + 1] + nb[i * 3 + 2] * nb[j * 3 + 2] > 0.95) { gi = grp[j]; break; }
    grp[i] = gi >= 0 ? gi : i; L.push(i);
  }
  const sets = [];
  for (let s4 = 0; s4 < K; s4++) { const si = g.attributes[s4 ? 'skinIndex' + s4 : 'skinIndex'], sw = g.attributes[s4 ? 'skinWeight' + s4 : 'skinWeight']; if (si && sw) sets.push([si, sw]); }
  // gói gọn: chỉ giữ influence > 0 (đúng thứ tự như shader)
  let KK = 1;
  for (let i = 0; i < n; i++) { let c = 0; for (const [, sw] of sets) for (let k = 0; k < 4; k++) if (sw.getComponent(i, k) > 0) c++; KK = Math.max(KK, c); }
  const J = new Uint16Array(n * KK), Wt = new Float32Array(n * KK);
  for (let i = 0; i < n; i++) { let c = 0; for (const [si, sw] of sets) for (let k = 0; k < 4; k++) { const w = sw.getComponent(i, k); if (w > 0) { J[i * KK + c] = si.getComponent(i, k); Wt[i * KK + c] = w; c++; } } }
  // stencil mặt giới hạn trên topo hàn theo VỊ TRÍ (bỏ qua seam UV và cạnh sharp — bề mặt liền)
  let lim = null;
  if (limit) {
    const pw = new Int32Array(n), pm = new Map(), rep = [];
    for (let i = 0; i < n; i++) { const k = Math.round(base[i * 3] * 1e5) + ',' + Math.round(base[i * 3 + 1] * 1e5) + ',' + Math.round(base[i * 3 + 2] * 1e5); let w = pm.get(k); if (w === undefined) { w = rep.length; pm.set(k, w); rep.push(i); } pw[i] = w; }
    const nw = rep.length, nbs = Array.from({length: nw}, () => new Map());   // hàng xóm → số mặt chung cạnh
    for (let f = 0; f < idx.length; f += 3) for (let k = 0; k < 3; k++) {
      const a = pw[idx[f + k]], c = pw[idx[f + (k + 1) % 3]]; if (a === c) continue;
      nbs[a].set(c, (nbs[a].get(c) || 0) + 1); nbs[c].set(a, (nbs[c].get(a) || 0) + 1);
    }
    const off = new Int32Array(nw + 1), self = new Float32Array(nw), L = [], Wl = [];
    for (let w = 0; w < nw; w++) {
      off[w] = L.length; const m = nbs[w], k = m.size, bn = [...m].filter(([, c]) => c === 1).map(([u]) => u);
      if (bn.length === 2) { self[w] = 2 / 3; for (const u of bn) { L.push(rep[u]); Wl.push(1 / 6); } }
      else if (bn.length === 0 && k >= 3) { const be = k === 3 ? 3 / 16 : 3 / (8 * k), chi = 1 / (3 / (8 * be) + k); self[w] = 1 - k * chi; for (const u of m.keys()) { L.push(rep[u]); Wl.push(chi); } }
      else self[w] = 1;   // góc / không đa tạp: giữ nguyên
    }
    off[nw] = L.length;
    lim = {pw, rep: Int32Array.from(rep), off, nbr: Int32Array.from(L), wts: Float32Array.from(Wl), self, lp: new Float32Array(n * 3), wp: new Float32Array(nw * 3)};
  }
  const mp = g.morphAttributes.position || [];
  const out = new Float32Array(n * 3); out.set(nb);
  const attr = new THREE.BufferAttribute(out, 3); attr.setUsage(THREE.DynamicDrawUsage); g.setAttribute('_dnrm', attr);
  const e = {id: _dn.length, o, attr, n, base, idx, grp, J, Wt, KK, morphs: mp.map(a => Float32Array.from(a.array)),
    B: Float32Array.from(o.bindMatrix.elements), Mi: Float32Array.from(o.bindMatrixInverse.elements), dp: new Float32Array(n * 3), acc: new Float32Array(n * 3), lim, last: null};
  _dn.push(e); o.userData.dn = e; if (_dnW) { _dnW.terminate(); _dnW = null; _dnBusy = false; } return true;
}

// Thuần tính toán (chạy cả trong Worker): morph + DQ y hệt shader HANA_DQ → normal theo góc góc-mặt (Blender) → out (object space)
function dnCompute(e, dq, inf, out) {
  const {n, base, J, Wt, KK, dp, morphs, B, Mi, idx, grp, acc} = e;
  dp.set(base);
  for (let t = 0; t < morphs.length; t++) { const w = inf[t]; if (!w) continue; const a = morphs[t]; for (let i = 0; i < n * 3; i++) dp[i] += w * a[i]; }
  for (let i = 0; i < n; i++) {
    const x0 = dp[i * 3], y0 = dp[i * 3 + 1], z0 = dp[i * 3 + 2];
    const bx = B[0] * x0 + B[4] * y0 + B[8] * z0 + B[12], by = B[1] * x0 + B[5] * y0 + B[9] * z0 + B[13], bz = B[2] * x0 + B[6] * y0 + B[10] * z0 + B[14];
    let qx = 0, qy = 0, qz = 0, qw = 0, dx = 0, dy = 0, dz = 0, dw = 0, tot = 0, ssw = 0;
    let s00 = 0, s01 = 0, s02 = 0, s03 = 0, s10 = 0, s11 = 0, s12 = 0, s13 = 0, s20 = 0, s21 = 0, s22 = 0, s23 = 0;
    for (let k = 0; k < KK; k++) {
      const w = Wt[i * KK + k]; if (w <= 0) continue;
      const o2 = J[i * KK + k] * 24;
      let a = dq[o2], b = dq[o2 + 1], c = dq[o2 + 2], d = dq[o2 + 3], ex = dq[o2 + 4], ey = dq[o2 + 5], ez = dq[o2 + 6], ew = dq[o2 + 7];
      if (qx * a + qy * b + qz * c + qw * d < 0) { a = -a; b = -b; c = -c; d = -d; ex = -ex; ey = -ey; ez = -ez; ew = -ew; }
      qx += w * a; qy += w * b; qz += w * c; qw += w * d; dx += w * ex; dy += w * ey; dz += w * ez; dw += w * ew; tot += w;
      if (dq[o2 + 20] > 0.5) { ssw += w; s00 += w * dq[o2 + 8]; s01 += w * dq[o2 + 9]; s02 += w * dq[o2 + 10]; s03 += w * dq[o2 + 11]; s10 += w * dq[o2 + 12]; s11 += w * dq[o2 + 13]; s12 += w * dq[o2 + 14]; s13 += w * dq[o2 + 15]; s20 += w * dq[o2 + 16]; s21 += w * dq[o2 + 17]; s22 += w * dq[o2 + 18]; s23 += w * dq[o2 + 19]; }
    }
    let px = bx, py = by, pz = bz;
    if (ssw > 0 && tot > 0) { const a = tot - ssw, it = 1 / tot; s00 += a; s11 += a; s22 += a;
      px = (s00 * bx + s01 * by + s02 * bz + s03) * it; py = (s10 * bx + s11 * by + s12 * bz + s13) * it; pz = (s20 * bx + s21 * by + s22 * bz + s23) * it; }
    const ln = Math.max(Math.sqrt(qx * qx + qy * qy + qz * qz + qw * qw), 1e-8); qx /= ln; qy /= ln; qz /= ln; qw /= ln; dx /= ln; dy /= ln; dz /= ln; dw /= ln;
    const cx = qy * pz - qz * py + qw * px, cy = qz * px - qx * pz + qw * py, cz = qx * py - qy * px + qw * pz;
    let rx = px + 2 * (qy * cz - qz * cy), ry = py + 2 * (qz * cx - qx * cz), rz = pz + 2 * (qx * cy - qy * cx);
    rx += 2 * (qw * dx - dw * qx + (qy * dz - qz * dy)); ry += 2 * (qw * dy - dw * qy + (qz * dx - qx * dz)); rz += 2 * (qw * dz - dw * qz + (qx * dy - qy * dx));
    dp[i * 3] = rx; dp[i * 3 + 1] = ry; dp[i * 3 + 2] = rz;
  }
  let P = dp;
  if (e.lim) {   // vị trí trên mặt giới hạn Subdivision (Loop) — chỉ để tính normal
    const {pw, rep, off, nbr, wts, self, lp, wp} = e.lim, nw = rep.length;
    for (let w = 0; w < nw; w++) {
      const r = rep[w] * 3, sw = self[w]; let x = sw * dp[r], y = sw * dp[r + 1], z = sw * dp[r + 2];
      for (let q = off[w]; q < off[w + 1]; q++) { const u = nbr[q] * 3, k = wts[q]; x += k * dp[u]; y += k * dp[u + 1]; z += k * dp[u + 2]; }
      wp[w * 3] = x; wp[w * 3 + 1] = y; wp[w * 3 + 2] = z;
    }
    for (let i = 0; i < n; i++) { const w = pw[i] * 3; lp[i * 3] = wp[w]; lp[i * 3 + 1] = wp[w + 1]; lp[i * 3 + 2] = wp[w + 2]; }
    P = lp;
  }
  acc.fill(0);
  for (let f = 0; f < idx.length; f += 3) {
    const a = idx[f], b = idx[f + 1], c = idx[f + 2];
    const ax = P[a * 3], ay = P[a * 3 + 1], az = P[a * 3 + 2], bx = P[b * 3], by = P[b * 3 + 1], bz = P[b * 3 + 2], cx = P[c * 3], cy = P[c * 3 + 1], cz = P[c * 3 + 2];
    const ux = bx - ax, uy = by - ay, uz = bz - az, vx = cx - ax, vy = cy - ay, vz = cz - az, wx = cx - bx, wy = cy - by, wz = cz - bz;
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const nl = Math.sqrt(nx * nx + ny * ny + nz * nz); if (nl < 1e-14) continue; nx /= nl; ny /= nl; nz /= nl;
    const lu = Math.sqrt(ux * ux + uy * uy + uz * uz) || 1, lv = Math.sqrt(vx * vx + vy * vy + vz * vz) || 1, lw = Math.sqrt(wx * wx + wy * wy + wz * wz) || 1;
    const A = Math.acos(Math.max(-1, Math.min(1, (ux * vx + uy * vy + uz * vz) / (lu * lv))));
    const Bq = Math.acos(Math.max(-1, Math.min(1, (-ux * wx - uy * wy - uz * wz) / (lu * lw))));
    const C = Math.max(0, Math.PI - A - Bq);
    let v = grp[a] * 3; acc[v] += nx * A; acc[v + 1] += ny * A; acc[v + 2] += nz * A; v = grp[b] * 3; acc[v] += nx * Bq; acc[v + 1] += ny * Bq; acc[v + 2] += nz * Bq; v = grp[c] * 3; acc[v] += nx * C; acc[v + 1] += ny * C; acc[v + 2] += nz * C;
  }
  for (let i = 0; i < n; i++) {
    const gi = grp[i]; const x = acc[gi * 3], y = acc[gi * 3 + 1], z = acc[gi * 3 + 2];
    const ox = Mi[0] * x + Mi[4] * y + Mi[8] * z, oy = Mi[1] * x + Mi[5] * y + Mi[9] * z, oz = Mi[2] * x + Mi[6] * y + Mi[10] * z;
    const l = Math.sqrt(ox * ox + oy * oy + oz * oz); if (l < 1e-12) continue; out[i * 3] = ox / l; out[i * 3 + 1] = oy / l; out[i * 3 + 2] = oz / l;
  }
}

// trạng thái hiện tại của 1 mesh (texture DQ shader đang đọc + morph) — null nếu không cần / không đổi
function _dnState(e) {
  const o = e.o; if (!o.parent) return null;
  for (let p = o; p; p = p.parent) if (!p.visible) return null;
  const T = o.material && o.material.uniforms && o.material.uniforms.uDQTex && o.material.uniforms.uDQTex.value; if (!T || !T.image) return null;
  return {dq: T.image.data, inf: o.morphTargetInfluences || [], stamp: _texStamp(T.image.data)};
}
// không đổi so với lần tính trước → bỏ qua (giữ pose đứng yên = 0 chi phí). Texture DQ so 1 lần / lượt (dùng chung nhiều mesh) → "tem" tăng khi đổi
const _texRec = new WeakMap();
let _dnPass = 0;
function _texStamp(data) {
  let r = _texRec.get(data);
  if (!r) { r = {snap: Float32Array.from(data), stamp: 1, pass: _dnPass}; _texRec.set(data, r); return r.stamp; }
  if (r.pass === _dnPass) return r.stamp;
  r.pass = _dnPass;
  const a = r.snap; for (let i = 0; i < data.length; i++) if (a[i] !== data[i]) { a.set(data); r.stamp++; break; }
  return r.stamp;
}
function _dnSame(e, st, L = e.last) {
  if (!L || L.stamp !== st.stamp || L.inf.length !== st.inf.length) return false;
  for (let i = 0; i < st.inf.length; i++) if (L.inf[i] !== st.inf[i]) return false;
  return true;
}
function _dnSnap(st) { return {stamp: st.stamp, inf: Array.from(st.inf)}; }

// đồng bộ (chụp ảnh / harness): tính ngay trên luồng chính
export function deformNormals() {
  _dnSeq++; _dnPass++;   // kết quả worker đang bay về là cũ hơn → bỏ
  for (const e of _dn) { e.sent = null; const st = _dnState(e); if (!st) continue; if (_dnSame(e, st)) continue; e.last = _dnSnap(st); dnCompute(e, st.dq, st.inf, e.attr.array); e.attr.needsUpdate = true; }
}

// bất đồng bộ (mỗi khung hình): Worker tính, luồng chính chỉ so sánh + chép kết quả. Đứng yên = không tính gì.
let _dnW = null, _dnBusy = false, _dnPend = false, _dnSeq = 0, _dnCb = null, _dnFail = false;
export function onDeformNormals(cb) { _dnCb = cb; }
function _dnWorker() {
  if (_dnW) return _dnW;
  if (_dnFail) return null;   // worker hỏng trên máy này → tính trên luồng chính
  const src = dnCompute.toString() + `
const E = new Map();
onmessage = ev => {
  const m = ev.data;
  if (m.init) { for (const e of m.init) E.set(e.id, e); return; }
  const res = [];
  for (const j of m.jobs) { const e = E.get(j.id); if (!e) continue; const out = new Float32Array(e.n * 3); try { dnCompute(e, j.dq, j.inf, out); res.push({id: j.id, out}); } catch (err) {} }
  postMessage({seq: m.seq, res}, res.map(r => r.out.buffer));
};`;
  try {
    _dnW = new Worker(URL.createObjectURL(new Blob([src], {type: 'text/javascript'})));
  } catch (err) { _dnW = null; return null; }
  _dnW.postMessage({init: _dn.map(e => ({id: e.id, n: e.n, base: e.base, idx: e.idx, grp: e.grp, J: e.J, Wt: e.Wt, KK: e.KK, morphs: e.morphs, B: e.B, Mi: e.Mi, dp: new Float32Array(e.n * 3), acc: new Float32Array(e.n * 3), lim: e.lim && {...e.lim, lp: new Float32Array(e.n * 3), wp: new Float32Array(e.lim.wp.length)}}))});
  _dnW.onerror = () => { try { _dnW.terminate(); } catch (e) {} _dnW = null; _dnBusy = false; _dnFail = true; for (const e of _dn) e.sent = null; deformNormals(); };
  _dnW.onmessage = ev => {
    _dnBusy = false;
    if (ev.data.seq === _dnSeq) {
      for (const r of ev.data.res) { const e = _dn[r.id]; if (e && e.sent) { e.attr.array.set(r.out); e.attr.needsUpdate = true; e.last = e.sent; e.sent = null; } }
      for (const e of _dn) if (e.sent) e.sent = null;   // mesh lỗi trong worker → lần sau tính lại
      _dnCb && _dnCb();
    }
    if (_dnPend) { _dnPend = false; deformNormalsAsync(); }
  };
  return _dnW;
}
let _dnBusyT = 0;
export function deformNormalsAsync() {
  const jobs = [], dqCache = new Map();
  // mesh chưa từng có normal đúng (vừa hiện / vừa nạp) → tính NGAY, đồng bộ: không bao giờ hiện normal tư thế nghỉ
  let first = false; for (const e of _dn) if (!e.last && !e.sent && _dnState(e)) { first = true; break; }
  if (first) { deformNormals(); return; }
  if (_dnBusy && performance.now() - _dnBusyT > 600) { _dnBusy = false; for (const e of _dn) e.sent = null; _dnSeq++; }   // worker treo / lỗi → bỏ lượt, làm lại
  if (_dnBusy) { _dnPend = true; return; }   // kết quả về sẽ tự gọi lại
  _dnPass++;
  for (const e of _dn) {
    const st = _dnState(e); if (!st || _dnSame(e, st, e.sent || e.last)) continue;
    let dq = dqCache.get(st.dq); if (!dq) { dq = Float32Array.from(st.dq); dqCache.set(st.dq, dq); }
    e.sent = _dnSnap(st);
    jobs.push({id: e.id, dq: dq, inf: Float32Array.from(st.inf)});
  }
  if (!jobs.length) return;
  const w = _dnWorker();
  if (!w) { for (const j of jobs) { const e = _dn[j.id]; dnCompute(e, j.dq, j.inf, e.attr.array); e.attr.needsUpdate = true; e.last = e.sent; e.sent = null; } return; }
  _dnBusy = true; _dnBusyT = performance.now(); w.postMessage({seq: ++_dnSeq, jobs});
}
