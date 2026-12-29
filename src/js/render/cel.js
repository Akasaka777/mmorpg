// The anime look (v0.8), shared by every toon material through three.js' own shader chunks:
//  - light falls into two tones with a painted, slightly warm edge between them; the tone in the shade is cool and clear, never grey;
//  - what stands in a cast shadow gets the very same tone as what faces away from the sun, so shapes and shadows read as one;
//  - a light grade over the finished picture: clearer colours, open shadows, highlights that do not burn out.
import * as THREE from 'three';

const C = THREE.ShaderChunk;
if (!C.agCel) {
  C.agCel = '1';
  // agShade: the tone in the shade; agTurn: the tint where light turns into shade; agBand: where that happens (N.L); agSh: cast shadow.
  // (plain globals: a material may set its own before the lights are added up, as the body shader does for skin)
  C.gradientmap_pars_fragment = /* glsl */`
#ifdef USE_GRADIENTMAP
  uniform sampler2D gradientMap;
#endif
float agSh = 1.0; vec3 agShade = vec3(0.43, 0.46, 0.72); vec3 agTurn = vec3(1.05, 0.96, 0.9); vec2 agBand = vec2(-0.12, 0.42);
vec3 getGradientIrradiance( vec3 normal, vec3 lightDirection ) {
  float lit = smoothstep( agBand.x, agBand.y, dot( normal, lightDirection ) ) * agSh;
  return mix( agShade, vec3( 1.0 ), lit ) * mix( vec3( 1.0 ), agTurn, 4.0 * lit * ( 1.0 - lit ) );
}
`;
  C.lights_fragment_begin = C.lights_fragment_begin.replace(/directLight\.color \*= (\( directLight\.visible && receiveShadow \) \? getShadow\( directionalShadowMap[^;]*);/, (_, s) => `
    #ifdef TOON
      agSh = dot( geometryNormal, directLight.direction ) > agBand.x ? ( ${s} ) : 1.0; // (what faces away from the sun is in the shade as it is)
    #else
      directLight.color *= ${s};
    #endif`);
  // a lamp that is out, or too far away to reach this point, is not worked out at all (v0.17.1)
  C.lights_fragment_begin = C.lights_fragment_begin.replace(/(pointLight = pointLights\[ i \];)([\s\S]*?RE_Direct\([^;]*;)/, (_, a, b) => `${a}
		if ( pointLight.color.r + pointLight.color.g + pointLight.color.b > 0.0 && ( pointLight.distance == 0.0 || distance( pointLight.position, geometryPosition ) < pointLight.distance ) ) {${b}
		}`);
  // the soft edge of a cast shadow takes 16 looks at the shadow map; six of them tell whether there is an edge at all (v0.17.1: a line across the 4 x 4 points always crosses one of the six)
  C.shadowmap_pars_fragment = C.shadowmap_pars_fragment.replace('return step( compare, unpackRGBAToDepth( texture2D( depths, uv ) ) );', 'return step( compare, unpackRGBAToDepth( textureLod( depths, uv, 0.0 ) ) );')
    .replace(/(uv -= f \* texelSize;\s*)(shadow = \(\s*texture2DCompare\( shadowMap, uv, shadowCoord\.z \) \+[\s\S]*?\) \* \( 1\.0 \/ 9\.0 \);)(\s*#elif defined\( SHADOWMAP_TYPE_VSM \))/, (_, a, b, c) => `${a}
      float agSix = texture2DCompare( shadowMap, uv, shadowCoord.z ) + texture2DCompare( shadowMap, uv + texelSize, shadowCoord.z ) + texture2DCompare( shadowMap, uv - texelSize, shadowCoord.z )
        + texture2DCompare( shadowMap, uv + 2.0 * texelSize, shadowCoord.z ) + texture2DCompare( shadowMap, uv + vec2( 2.0 * dx, -dy ), shadowCoord.z ) + texture2DCompare( shadowMap, uv + vec2( -dx, 2.0 * dy ), shadowCoord.z );
      if ( agSix > 5.5 ) shadow = 1.0; else if ( agSix < 0.5 ) shadow = 0.0; else { ${b} }${c}`);
  C.tonemapping_pars_fragment = C.tonemapping_pars_fragment.replace('vec3 CustomToneMapping( vec3 color ) { return color; }', /* glsl */`
vec3 CustomToneMapping( vec3 c ) {
  c *= toneMappingExposure; float l = dot( c, vec3( 0.25, 0.65, 0.10 ) );
  c = max( vec3( 0.0 ), mix( vec3( l ), c, 1.14 ) );
  c += vec3( 0.010, 0.009, 0.020 ) * ( 1.0 - min( 1.0, l * 3.0 ) );
  float m = max( c.r, max( c.g, c.b ) ); if ( m > 0.8 ) { float h = m - 0.8, t = 0.8 + h / ( 1.0 + h * 3.4 ); c = mix( c * ( t / m ), min( c, vec3( 1.0 ) ), 0.25 ); } // (strong light keeps its hue)
  return c;
}`);
}
export function anime(renderer, exposure = 1) { renderer.toneMapping = THREE.CustomToneMapping; renderer.toneMappingExposure = exposure; return renderer; }

// ink: the colour of an outline is a deep, warm shade of what it surrounds (linear r, g, b)
export function inkOf(r, g, b, out = [0, 0, 0], a = 0) { const l = 0.3 * r + 0.6 * g + 0.1 * b, k = 0.2; out[a] = (l + (r - l) * 1.5) * k * 1.1 + 0.022; out[a + 1] = (l + (g - l) * 1.5) * k * 0.8 + 0.008; out[a + 2] = (l + (b - l) * 1.5) * k + 0.022; for (let i = 0; i < 3; i++) out[a + i] = Math.min(1, Math.max(0, out[a + i])); return out; }
// the mean colour of a painted texture (linear), worked out once
let probe = null;
export function meanOf(tex) {
  if (!tex || !tex.image) return [1, 1, 1]; if (tex.userData.mean) return tex.userData.mean;
  if (!probe) { const c = document.createElement('canvas'); c.width = c.height = 8; probe = c.getContext('2d', { willReadFrequently: true }); }
  probe.clearRect(0, 0, 8, 8); probe.drawImage(tex.image, 0, 0, 8, 8); const D = probe.getImageData(0, 0, 8, 8).data, s = [0, 0, 0]; let w = 1e-6;
  for (let i = 0; i < D.length; i += 4) { const a = D[i + 3] / 255; w += a; for (let k = 0; k < 3; k++) s[k] += Math.pow(D[i + k] / 255, 2.2) * a; }
  return (tex.userData.mean = s.map((v) => v / w));
}
