/**
 * Soft shadows as the sun makes them (PCSS, V77): sharp where a thing touches the ground, softer the
 * further the shadow falls from what casts it, because the sun is a disc and not a point.
 *
 * For each point: look round it in the shadow map for what stands between it and the sun, take the
 * mean distance to that, and blur the shadow's edge by as much as the sun's disc would.
 *
 * It replaces three.js's basic shadow lookup, which is shared by the whole page, so a stage patches on
 * start and restores when it is left. Phones keep three's own small filter.
 */
import * as THREE from "three";

/** tan of the sun's apparent width (0.53°), widened a little: thin cloud and haze soften it further. */
const SUN = 0.0093 * 1.7;

const PCSS = /* glsl */ `
		const float shadowSlope = 1.6;
		float pcssNoise( vec2 p ) { return fract( 52.9829189 * fract( dot( p, vec2( 0.06711056, 0.00583715 ) ) ) ); }
		vec2 pcssDisc( int i, float n, float phi ) {
			float r = sqrt( ( float( i ) + 0.5 ) / n ); float a = float( i ) * 2.399963229728653 + phi;
			return vec2( cos( a ), sin( a ) ) * r;
		}
		// shadowRadius carries the sun's width: how far the edge spreads (in map widths) per unit of depth.
		float getShadow( sampler2D shadowMap, vec2 shadowMapSize, float shadowIntensity, float shadowBias, float shadowRadius, vec4 shadowCoord ) {
			shadowCoord.xyz /= shadowCoord.w;
			shadowCoord.z += shadowBias;
			vec2 e = abs( shadowCoord.xy - 0.5 );
			if ( max( e.x, e.y ) >= 0.5 || shadowCoord.z > 1.0 ) return 1.0;
			float texel = 1.0 / shadowMapSize.x;
			float phi = pcssNoise( gl_FragCoord.xy ) * 6.2831853;
			float reach = clamp( shadowRadius * 0.16, texel * 3.0, 0.02 );
			float sum = 0.0; float count = 0.0;
			for ( int i = 0; i < 9; i ++ ) {
				float d = texture2D( shadowMap, shadowCoord.xy + pcssDisc( i, 9.0, phi ) * reach ).r;
				if ( d < shadowCoord.z ) { sum += d; count += 1.0; }
			}
			if ( count < 0.5 ) return 1.0;
			float spread = clamp( ( shadowCoord.z - sum / count ) * shadowRadius, texel * 2.6, 0.02 );
			// Ground that slopes away from the sun would shade itself in steps: each tap is compared with the
			// depth the ground itself has there (its plane, from the screen's derivatives).
			vec3 dx = dFdx( shadowCoord.xyz ); vec3 dy = dFdy( shadowCoord.xyz );
			float det = dx.x * dy.y - dx.y * dy.x;
			vec2 plane = abs( det ) < 1e-12 ? vec2( 0.0 ) : vec2( dy.y * dx.z - dx.y * dy.z, dx.x * dy.z - dy.x * dx.z ) / det;
			plane = clamp( plane, -shadowSlope, shadowSlope );
			float lit = 0.0;
			for ( int i = 0; i < 18; i ++ ) {
				vec2 o = pcssDisc( i, 18.0, phi ) * spread;
				lit += step( shadowCoord.z + min( 0.0, dot( plane, o ) ) - texel * shadowSlope * 0.35, texture2D( shadowMap, shadowCoord.xy + o ).r );
			}
			// The map ends somewhere: let shadows fade out before its edge, never cut off in a line.
			float edge = smoothstep( 0.42, 0.5, max( e.x, e.y ) );
			return mix( 1.0, mix( lit / 18.0, 1.0, edge ), shadowIntensity );
		}
`;

let original: string | null = null;

/** Turn soft shadows on for this renderer. `lite`: three's own filter instead. */
export function softShadows(renderer: THREE.WebGLRenderer, lite: boolean) {
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = lite ? THREE.PCFShadowMap : THREE.BasicShadowMap;
  if (lite || original) return;
  const patched = pcssChunk(THREE.ShaderChunk.shadowmap_pars_fragment);
  if (!patched) return; // another three.js version: plain shadows still work
  original = THREE.ShaderChunk.shadowmap_pars_fragment;
  THREE.ShaderChunk.shadowmap_pars_fragment = patched;
}

/** three's shadow chunk with its basic lookup (the last of its three `getShadow`s) replaced. */
export function pcssChunk(chunk: string) {
  const name = "float getShadow(";
  const vsm = chunk.indexOf(name, chunk.indexOf("SHADOWMAP_TYPE_VSM"));
  const from = vsm < 0 ? -1 : chunk.indexOf(name, vsm + name.length);
  const end = chunk.indexOf("return mix( 1.0, shadow, shadowIntensity );", from);
  const close = chunk.indexOf("}", end);
  if (from < 0 || end < 0 || close < 0) return null;
  return chunk.slice(0, from) + PCSS + chunk.slice(close + 1);
}

export function restoreShadows() {
  if (original) THREE.ShaderChunk.shadowmap_pars_fragment = original;
  original = null;
}

/**
 * Put the sun's shadow map round `at`, `half` metres to each side, moved in whole texels so edges do
 * not crawl as the camera travels.
 */
const right = new THREE.Vector3();
const up = new THREE.Vector3();
const spot = new THREE.Vector3();
export function aimShadow(
  sun: THREE.DirectionalLight,
  sunDir: THREE.Vector3,
  at: THREE.Vector3,
  half: number,
  back: number,
  lite: boolean,
) {
  const cam = sun.shadow.camera;
  // Sizes come in steps, so the map is still while the subject stays about as far off.
  const size = Math.pow(1.25, Math.ceil(Math.log(half) / Math.log(1.25)));
  if (Math.abs(cam.right - size) > 1e-6) {
    cam.left = cam.bottom = -size;
    cam.right = cam.top = size;
    cam.updateProjectionMatrix();
  }
  const texel = (size * 2) / sun.shadow.mapSize.x;
  right.set(0, 1, 0).cross(sunDir).normalize();
  up.copy(sunDir).cross(right).normalize();
  spot.copy(at);
  const a = spot.dot(right);
  const b = spot.dot(up);
  spot.addScaledVector(right, Math.round(a / texel) * texel - a);
  spot.addScaledVector(up, Math.round(b / texel) * texel - b);
  sun.target.position.copy(spot);
  sun.position.copy(spot).addScaledVector(sunDir, back);
  sun.target.updateMatrixWorld();
  sun.updateMatrixWorld();
  sun.shadow.normalBias = texel * 2.2;
  sun.shadow.radius = lite ? 3 : (SUN * (cam.far - cam.near)) / (size * 2);
}
