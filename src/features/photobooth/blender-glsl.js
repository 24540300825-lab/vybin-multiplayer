// GLSL của các node shader Blender (đúng công thức của Blender / EEVEE) — dùng cho graph HANA được dịch nguyên văn
// (tools/photobooth/nodec.py → src/features/photobooth/npr-graphs.js). Toạ độ theo Blender: Z hướng lên.
export const BL_LIB = `
#ifndef LZ_DECL
#define LZ_DECL
uniform int uLZ;   // luôn = 0: biên vòng lặp không hằng → ANGLE/D3D (FXC) không unroll, biên dịch nhanh, không treo GPU
#endif
vec3 bN, bI, bP, bO, bUV, bCam, bT, bObjLoc; float bObjRand, bBack; mat3 bO2W, bW2O, bW2C, bC2W;
float bAvg( vec3 v ) { return ( v.x + v.y + v.z ) / 3.0; }
float bBW( vec3 c ) { return dot( c, vec3( 0.2126729, 0.7151522, 0.0721750 ) ); }
float bDiv( float a, float b ) { return b != 0.0 ? a / b : 0.0; }
vec3 bDiv3( vec3 a, vec3 b ) { return vec3( bDiv( a.x, b.x ), bDiv( a.y, b.y ), bDiv( a.z, b.z ) ); }
float bFract( float a ) { return a - floor( a ); }
float bSqrt( float a ) { return a > 0.0 ? sqrt( a ) : 0.0; }
float bPow( float a, float b ) { if ( a >= 0.0 ) return pow( a, b ); float r = mod( b, 1.0 ); if ( r > 0.999 || r < 0.001 ) { float y = pow( -a, floor( b + 0.5 ) ); return mod( floor( b + 0.5 ), 2.0 ) == 0.0 ? y : -y; } return 0.0; }
float bLog( float a, float b ) { return ( a > 0.0 && b > 0.0 ) ? log( a ) / log( b ) : 0.0; }
float bMod( float a, float b ) { return b != 0.0 ? a - b * trunc( a / b ) : 0.0; }
float bFMod( float a, float b ) { return b != 0.0 ? a - b * floor( a / b ) : 0.0; }
vec3 bNorm( vec3 v ) { float l = length( v ); return l > 0.0 ? v / l : vec3( 0.0 ); }
float bMapLin( float v, float a, float b, float c, float d, bool cl ) {
  float f = b != a ? ( v - a ) / ( b - a ) : 0.0; float r = c + f * ( d - c );
  return cl ? clamp( r, min( c, d ), max( c, d ) ) : r; }
float bMapSmooth( float v, float a, float b, float c, float d, bool cl ) {
  float f = 0.0; if ( b != a ) { f = clamp( ( v - a ) / ( b - a ), 0.0, 1.0 ); f = f * f * ( 3.0 - 2.0 * f ); }
  return c + f * ( d - c ); }
float bMapSmoother( float v, float a, float b, float c, float d, bool cl ) {
  float f = 0.0; if ( b != a ) { f = clamp( ( v - a ) / ( b - a ), 0.0, 1.0 ); f = f * f * f * ( f * ( f * 6.0 - 15.0 ) + 10.0 ); }
  return c + f * ( d - c ); }
vec4 bMixMix( float f, vec4 a, vec4 b ) { return vec4( mix( a.rgb, b.rgb, f ), a.a ); }
vec4 bMixMul( float f, vec4 a, vec4 b ) { return vec4( mix( a.rgb, a.rgb * b.rgb, f ), a.a ); }
vec4 bMixAdd( float f, vec4 a, vec4 b ) { return vec4( mix( a.rgb, a.rgb + b.rgb, f ), a.a ); }
vec4 bMixSub( float f, vec4 a, vec4 b ) { return vec4( mix( a.rgb, a.rgb - b.rgb, f ), a.a ); }
vec4 bMixScreen( float f, vec4 a, vec4 b ) { float fm = 1.0 - f; return vec4( vec3( 1.0 ) - ( vec3( fm ) + f * ( 1.0 - b.rgb ) ) * ( 1.0 - a.rgb ), a.a ); }
vec4 bMixDarken( float f, vec4 a, vec4 b ) { return vec4( mix( a.rgb, min( a.rgb, b.rgb ), f ), a.a ); }
vec4 bMixLighten( float f, vec4 a, vec4 b ) { return vec4( mix( a.rgb, max( a.rgb, b.rgb ), f ), a.a ); }
vec4 bMixSoft( float f, vec4 a, vec4 b ) { vec3 one = vec3( 1.0 ); vec3 scr = one - ( one - b.rgb ) * ( one - a.rgb );
  return vec4( ( 1.0 - f ) * a.rgb + f * ( ( one - a.rgb ) * b.rgb * a.rgb + a.rgb * scr ), a.a ); }
vec4 bMixOverlay( float f, vec4 a, vec4 b ) { vec3 r; float fm = 1.0 - f;
  r.r = a.r < 0.5 ? a.r * ( fm + 2.0 * f * b.r ) : 1.0 - ( fm + 2.0 * f * ( 1.0 - b.r ) ) * ( 1.0 - a.r );
  r.g = a.g < 0.5 ? a.g * ( fm + 2.0 * f * b.g ) : 1.0 - ( fm + 2.0 * f * ( 1.0 - b.g ) ) * ( 1.0 - a.g );
  r.b = a.b < 0.5 ? a.b * ( fm + 2.0 * f * b.b ) : 1.0 - ( fm + 2.0 * f * ( 1.0 - b.b ) ) * ( 1.0 - a.b );
  return vec4( r, a.a ); }

// ---- Blender hash (Bob Jenkins lookup3) + Perlin + fBm (= gpu_shader_material_noise / hash) ----
uint bRot( uint x, uint k ) { return ( x << k ) | ( x >> ( 32u - k ) ); }
#define B_FINAL(a,b,c) { c ^= b; c -= bRot(b,14u); a ^= c; a -= bRot(c,11u); b ^= a; b -= bRot(a,25u); c ^= b; c -= bRot(b,16u); a ^= c; a -= bRot(c,4u); b ^= a; b -= bRot(a,14u); c ^= b; c -= bRot(b,24u); }
#define B_MIX(a,b,c) { a -= c; a ^= bRot(c,4u); c += b; b -= a; b ^= bRot(a,6u); a += c; c -= b; c ^= bRot(b,8u); b += a; a -= c; a ^= bRot(c,16u); c += b; b -= a; b ^= bRot(a,19u); a += c; c -= b; c ^= bRot(b,4u); b += a; }
uint bHash3( uint kx, uint ky, uint kz ) { uint a, b, c; a = b = c = 0xdeadbeefu + ( 3u << 2u ) + 13u; c += kz; b += ky; a += kx; B_FINAL( a, b, c ); return c; }
uint bHash4( uint kx, uint ky, uint kz, uint kw ) { uint a, b, c; a = b = c = 0xdeadbeefu + ( 4u << 2u ) + 13u; a += kx; b += ky; c += kz; B_MIX( a, b, c ); a += kw; B_FINAL( a, b, c ); return c; }
float bHashV3( vec3 k ) { return float( bHash3( floatBitsToUint( k.x ), floatBitsToUint( k.y ), floatBitsToUint( k.z ) ) ) / 4294967295.0; }
float bHashV4( vec4 k ) { return float( bHash4( floatBitsToUint( k.x ), floatBitsToUint( k.y ), floatBitsToUint( k.z ), floatBitsToUint( k.w ) ) ) / 4294967295.0; }
vec3 bHashV3V3( vec3 k ) { return fract( sin( vec3( dot( k, vec3( 127.1, 311.7, 74.7 ) ), dot( k, vec3( 269.5, 183.3, 246.1 ) ), dot( k, vec3( 113.5, 271.9, 124.6 ) ) ) ) * 43758.5453 ); }
float bFade( float t ) { return t * t * t * ( t * ( t * 6.0 - 15.0 ) + 10.0 ); }
float bNegIf( float v, uint c ) { return c != 0u ? -v : v; }
float bGrad( uint h, float x, float y, float z ) { h &= 15u; float u = h < 8u ? x : y; float vt = ( h == 12u || h == 14u ) ? x : z; float v = h < 4u ? y : vt;
  return bNegIf( u, h & 1u ) + bNegIf( v, h & 2u ); }
float bPerlin( vec3 p ) {
  vec3 fl = floor( p ); vec3 f = p - fl; ivec3 i = ivec3( fl ); uint X = uint( i.x ), Y = uint( i.y ), Z = uint( i.z );
  float u = bFade( f.x ), v = bFade( f.y ), w = bFade( f.z );
  float v0 = bGrad( bHash3( X, Y, Z ), f.x, f.y, f.z ), v1 = bGrad( bHash3( X + 1u, Y, Z ), f.x - 1.0, f.y, f.z );
  float v2 = bGrad( bHash3( X, Y + 1u, Z ), f.x, f.y - 1.0, f.z ), v3 = bGrad( bHash3( X + 1u, Y + 1u, Z ), f.x - 1.0, f.y - 1.0, f.z );
  float v4 = bGrad( bHash3( X, Y, Z + 1u ), f.x, f.y, f.z - 1.0 ), v5 = bGrad( bHash3( X + 1u, Y, Z + 1u ), f.x - 1.0, f.y, f.z - 1.0 );
  float v6 = bGrad( bHash3( X, Y + 1u, Z + 1u ), f.x, f.y - 1.0, f.z - 1.0 ), v7 = bGrad( bHash3( X + 1u, Y + 1u, Z + 1u ), f.x - 1.0, f.y - 1.0, f.z - 1.0 );
  float x1 = 1.0 - u, y1 = 1.0 - v, z1 = 1.0 - w;
  return z1 * ( y1 * ( v0 * x1 + v1 * u ) + v * ( v2 * x1 + v3 * u ) ) + w * ( y1 * ( v4 * x1 + v5 * u ) + v * ( v6 * x1 + v7 * u ) );
}
// Perlin của Blender, đúng công thức (fade + gradient) — chỉ thay hash lookup3 bằng bảng gradient tính sẵn (texture 32³, tuần hoàn 32 ô)
// → mỗi octave 8 lần texelFetch thay cho 8 lần hash (~400 phép tính). Không nội suy giá trị nên không có sọc.
uniform highp sampler3D uNoise3D;
// hash ô Voronoi (lookup3 của Blender, 3 kênh) tính sẵn cho 32³ ô (tuần hoàn 32) → 1 lần texelFetch thay cho 3 lần lookup3 (~120 phép tính) ở mỗi ô duyệt
// (27–125 ô / lần gọi). Ô trong [0, 32)³ trùng hệ số Blender; ngoài đó lặp lại (cùng phân bố ngẫu nhiên).
uniform highp sampler3D uHash3D;
vec3 bHashC( vec3 k ) { return texelFetch( uHash3D, ivec3( floor( k ) ) & 31, 0 ).xyz; }
vec3 bGT( ivec3 i ) { return round( texelFetch( uNoise3D, i & 31, 0 ).xyz * 2.0 - 1.0 ); }
float bSnoise( vec3 p ) {
  vec3 fl = floor( p ), f = p - fl; ivec3 i = ivec3( fl );
  float u = bFade( f.x ), v = bFade( f.y ), w = bFade( f.z );
  float v0 = dot( bGT( i ), f ), v1 = dot( bGT( i + ivec3( 1, 0, 0 ) ), f - vec3( 1.0, 0.0, 0.0 ) );
  float v2 = dot( bGT( i + ivec3( 0, 1, 0 ) ), f - vec3( 0.0, 1.0, 0.0 ) ), v3 = dot( bGT( i + ivec3( 1, 1, 0 ) ), f - vec3( 1.0, 1.0, 0.0 ) );
  float v4 = dot( bGT( i + ivec3( 0, 0, 1 ) ), f - vec3( 0.0, 0.0, 1.0 ) ), v5 = dot( bGT( i + ivec3( 1, 0, 1 ) ), f - vec3( 1.0, 0.0, 1.0 ) );
  float v6 = dot( bGT( i + ivec3( 0, 1, 1 ) ), f - vec3( 0.0, 1.0, 1.0 ) ), v7 = dot( bGT( i + ivec3( 1, 1, 1 ) ), f - vec3( 1.0 ) );
  float x1 = 1.0 - u, y1 = 1.0 - v, z1 = 1.0 - w;
  return ( z1 * ( y1 * ( v0 * x1 + v1 * u ) + v * ( v2 * x1 + v3 * u ) ) + w * ( y1 * ( v4 * x1 + v5 * u ) + v * ( v6 * x1 + v7 * u ) ) ) * 0.9820;
}
// gradient của bGrad(h) dưới dạng vector: bGrad(h, x, y, z) = dot( bGradV(h), (x, y, z) )
vec3 bGradV( uint h ) { h &= 15u; vec3 g = vec3( 0.0 );
  int ui = h < 8u ? 0 : 1; int vi = h < 4u ? 1 : ( ( h == 12u || h == 14u ) ? 0 : 2 );
  g[ ui ] += ( h & 1u ) != 0u ? -1.0 : 1.0; g[ vi ] += ( h & 2u ) != 0u ? -1.0 : 1.0; return g; }
float bSnoiseExact( vec3 p ) { float r = bPerlin( p ) * 0.9820; return ( isinf( r ) || isnan( r ) ) ? 0.0 : r; }
float bPerlinP( vec3 p ) {   // bPerlin tuần hoàn 32 ô (chỉ dùng để sinh texture)
  vec3 fl = floor( p ); vec3 f = p - fl; ivec3 i = ivec3( fl );
  uint X = uint( i.x & 31 ), Y = uint( i.y & 31 ), Z = uint( i.z & 31 ), X1 = uint( ( i.x + 1 ) & 31 ), Y1 = uint( ( i.y + 1 ) & 31 ), Z1 = uint( ( i.z + 1 ) & 31 );
  float u = bFade( f.x ), v = bFade( f.y ), w = bFade( f.z );
  float v0 = bGrad( bHash3( X, Y, Z ), f.x, f.y, f.z ), v1 = bGrad( bHash3( X1, Y, Z ), f.x - 1.0, f.y, f.z );
  float v2 = bGrad( bHash3( X, Y1, Z ), f.x, f.y - 1.0, f.z ), v3 = bGrad( bHash3( X1, Y1, Z ), f.x - 1.0, f.y - 1.0, f.z );
  float v4 = bGrad( bHash3( X, Y, Z1 ), f.x, f.y, f.z - 1.0 ), v5 = bGrad( bHash3( X1, Y, Z1 ), f.x - 1.0, f.y, f.z - 1.0 );
  float v6 = bGrad( bHash3( X, Y1, Z1 ), f.x, f.y - 1.0, f.z - 1.0 ), v7 = bGrad( bHash3( X1, Y1, Z1 ), f.x - 1.0, f.y - 1.0, f.z - 1.0 );
  float x1 = 1.0 - u, y1 = 1.0 - v, z1 = 1.0 - w;
  return z1 * ( y1 * ( v0 * x1 + v1 * u ) + v * ( v2 * x1 + v3 * u ) ) + w * ( y1 * ( v4 * x1 + v5 * u ) + v * ( v6 * x1 + v7 * u ) );
}
float bFbm( vec3 p, float detail, float rough, float lac, bool norm ) {
  float fscale = 1.0, amp = 1.0, maxamp = 0.0, sum = 0.0; int n = int( clamp( detail, 0.0, 15.0 ) );
  for ( int i = 0; i <= 15 + uLZ; i++ ) { if ( i > n ) break; float t = bSnoise( fscale * p ); sum += t * amp; maxamp += amp; amp *= clamp( rough, 0.0, 1.0 ); fscale *= lac; }
  float rmd = detail - floor( detail );
  if ( rmd != 0.0 ) { float t = bSnoise( fscale * p ); float sum2 = sum + t * amp;
    return norm ? mix( 0.5 * sum / maxamp + 0.5, 0.5 * sum2 / ( maxamp + amp ) + 0.5, rmd ) : mix( sum, sum2, rmd ); }
  return norm ? 0.5 * sum / maxamp + 0.5 : sum;
}
uint bHash2( uint kx, uint ky ) { uint a, b, c; a = b = c = 0xdeadbeefu + ( 2u << 2u ) + 13u; b += ky; a += kx; B_FINAL( a, b, c ); return c; }
float bHashF2( vec2 k ) { return float( bHash2( floatBitsToUint( k.x ), floatBitsToUint( k.y ) ) ) / 4294967295.0; }
vec3 bRandOff( float s ) { return vec3( 100.0 + bHashF2( vec2( s, 0.0 ) ) * 100.0, 100.0 + bHashF2( vec2( s, 1.0 ) ) * 100.0, 100.0 + bHashF2( vec2( s, 2.0 ) ) * 100.0 ); }
vec3 bDistort( vec3 p, float distortion ) {
  if ( distortion != 0.0 ) p += vec3( bSnoise( p + bRandOff( 0.0 ) ), bSnoise( p + bRandOff( 1.0 ) ), bSnoise( p + bRandOff( 2.0 ) ) ) * distortion;
  return p; }
float bNoiseFac( vec3 p, float detail, float rough, float lac, float distortion, bool norm ) {
  return bFbm( bDistort( p, distortion ), detail, rough, lac, norm ); }
vec4 bNoiseCol( vec3 p, float detail, float rough, float lac, float distortion, bool norm ) {
  p = bDistort( p, distortion );
  return vec4( bFbm( p, detail, rough, lac, norm ), bFbm( p + bRandOff( 3.0 ), detail, rough, lac, norm ), bFbm( p + bRandOff( 4.0 ), detail, rough, lac, norm ), 1.0 ); }
mat3 bEuler( vec3 e ) { float cx = cos( e.x ), sx = sin( e.x ), cy = cos( e.y ), sy = sin( e.y ), cz = cos( e.z ), sz = sin( e.z );
  return mat3( cy * cz, cy * sz, -sy,  sy * sx * cz - cx * sz, sy * sx * sz + cx * cz, cy * sx,  sy * cx * cz + sx * sz, sy * cx * sz - sx * cz, cy * cx ); }
vec3 bRgb2Hsv( vec3 c ) { float cmax = max( c.r, max( c.g, c.b ) ), cmin = min( c.r, min( c.g, c.b ) ), cd = cmax - cmin; float h = 0.0, s = 0.0, v = cmax;
  if ( cmax != 0.0 ) s = cd / cmax;
  if ( s != 0.0 ) { vec3 q = ( vec3( cmax ) - c ) / cd; if ( c.r == cmax ) h = q.b - q.g; else if ( c.g == cmax ) h = 2.0 + q.r - q.b; else h = 4.0 + q.g - q.r; h /= 6.0; if ( h < 0.0 ) h += 1.0; }
  return vec3( h, s, v ); }
vec3 bHsv2Rgb( vec3 hsv ) { float h = hsv.x, s = hsv.y, v = hsv.z; if ( s == 0.0 ) return vec3( v );
  if ( h == 1.0 ) h = 0.0; h *= 6.0; float i = floor( h ), f = h - i; float p = v * ( 1.0 - s ), q = v * ( 1.0 - s * f ), t = v * ( 1.0 - s * ( 1.0 - f ) );
  if ( i == 0.0 ) return vec3( v, t, p ); if ( i == 1.0 ) return vec3( q, v, p ); if ( i == 2.0 ) return vec3( p, v, t ); if ( i == 3.0 ) return vec3( p, q, v ); if ( i == 4.0 ) return vec3( t, p, v ); return vec3( v, p, q ); }
vec4 bHueSat( float hue, float sat, float val, float fac, vec4 col ) { vec3 hsv = bRgb2Hsv( col.rgb ); hsv.x = fract( hsv.x + hue + 0.5 ); hsv.y = clamp( hsv.y * sat, 0.0, 1.0 ); hsv.z *= val;
  return vec4( mix( col.rgb, max( bHsv2Rgb( hsv ), 0.0 ), fac ), col.a ); }
float bLayerFacing( float blend, vec3 N ) { float f = abs( dot( N, bI ) ); if ( blend != 0.5 ) { blend = clamp( blend, 0.0, 0.99999 ); blend = blend < 0.5 ? 2.0 * blend : 0.5 / ( 1.0 - blend ); f = pow( f, blend ); } return 1.0 - f; }
float bFresnelD( float cosi, float eta ) { float c = abs( cosi ), g = eta * eta - 1.0 + c * c; if ( g > 0.0 ) { g = sqrt( g ); float A = ( g - c ) / ( g + c ), B = ( c * ( g + c ) - 1.0 ) / ( c * ( g - c ) + 1.0 ); return 0.5 * A * A * ( 1.0 + B * B ); } return 1.0; }
float bLayerFresnel( float blend, vec3 N ) { float eta = max( 1.0 - blend, 1e-5 ); eta = 1.0 / eta; return bFresnelD( dot( bI, N ), eta ); }
vec3 bBump( float strength, float dist, float h, vec3 N, bool inv ) {
  vec3 dPdx = dFdx( bP ), dPdy = dFdy( bP ); vec3 R1 = cross( dPdy, N ), R2 = cross( N, dPdx ); float det = dot( dPdx, R1 );
  float dHdx = dFdx( h ), dHdy = dFdy( h ); vec3 surfgrad = dHdx * R1 + dHdy * R2;
  strength = max( strength, 0.0 ); dist *= inv ? -1.0 : 1.0;
  vec3 Nn = normalize( abs( det ) * N - dist * sign( det ) * surfgrad );
  return normalize( mix( N, Nn, strength ) ); }
void bVoronoiF1( vec3 coord, float randomness, out float dist, out vec3 col, out vec3 pos ) {
  vec3 cellPos = floor( coord ); vec3 local = coord - cellPos; float minD = 8.0; vec3 tOff = vec3( 0.0 ), tPos = vec3( 0.0 );
  for ( int k = -1; k <= 1 + uLZ; k++ ) for ( int j = -1; j <= 1 + uLZ; j++ ) for ( int i = -1; i <= 1 + uLZ; i++ ) {
    vec3 off = vec3( i, j, k ); vec3 pp = off + bHashC( cellPos + off ) * randomness; float d = distance( pp, local );
    if ( d < minD ) { tOff = off; minD = d; tPos = pp; } }
  dist = minD; col = bHashC( cellPos + tOff ); pos = tPos + cellPos;
}
float bVoronoiEdge( vec3 coord, float randomness ) {
  vec3 cellPos = floor( coord ); vec3 local = coord - cellPos; vec3 vc = vec3( 0.0 ); float md = 8.0;
  for ( int k = -1; k <= 1 + uLZ; k++ ) for ( int j = -1; j <= 1 + uLZ; j++ ) for ( int i = -1; i <= 1 + uLZ; i++ ) {
    vec3 off = vec3( i, j, k ); vec3 vp = off + bHashC( cellPos + off ) * randomness - local; float d = dot( vp, vp ); if ( d < md ) { md = d; vc = vp; } }
  md = 8.0;
  for ( int k = -1; k <= 1 + uLZ; k++ ) for ( int j = -1; j <= 1 + uLZ; j++ ) for ( int i = -1; i <= 1 + uLZ; i++ ) {
    vec3 off = vec3( i, j, k ); vec3 vp = off + bHashC( cellPos + off ) * randomness - local; vec3 pe = vp - vc;
    if ( dot( pe, pe ) > 0.0001 ) md = min( md, dot( ( vc + vp ) / 2.0, normalize( pe ) ) ); }
  return md;
}
void bVoronoiSmoothF1( vec3 coord, float smoothness, float randomness, out float dist, out vec3 col, out vec3 pos ) {
  smoothness = clamp( smoothness / 2.0, 0.0, 0.5 );
  vec3 cellPos = floor( coord ); vec3 local = coord - cellPos; float sd = 8.0; vec3 sc = vec3( 0.0 ), sp = vec3( 0.0 );
  for ( int k = -2; k <= 2 + uLZ; k++ ) for ( int j = -2; j <= 2 + uLZ; j++ ) for ( int i = -2; i <= 2 + uLZ; i++ ) {
    vec3 off = vec3( i, j, k ); vec3 hv = bHashC( cellPos + off ); vec3 pp = off + hv * randomness; float d = distance( pp, local );
    float h = smoothstep( 0.0, 1.0, 0.5 + 0.5 * ( sd - d ) / smoothness ); float cf = smoothness * h * ( 1.0 - h );
    sd = mix( sd, d, h ) - cf; cf /= 1.0 + 3.0 * smoothness;
    sc = mix( sc, hv, h ) - cf; sp = mix( sp, pp, h ) - cf; }
  dist = sd; col = sc; pos = cellPos + sp;
}
`;
