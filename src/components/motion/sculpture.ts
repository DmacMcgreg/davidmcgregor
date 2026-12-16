// One continuous tube with an elliptical cross-section, following a trefoil knot.
// Each instance joins two neighbouring slices. Use the curve itself to approximate
// light blocked by the other lobes before shading the fine flutes per pixel.
const common = `#version 300 es
precision highp float;
uniform float time, travel;
uniform vec2 pointer, resolution;
uniform vec3 frame;
const float tau = 6.283185307;
mat2 turn(float a) {
  float c = cos(a), s = sin(a);
  return mat2(c,s,-s,c);
}
`;

const tube = common + `
out vec3 normal, position, tangent;
out float rib, visibility;

vec3 curve(float u) {
  return vec3(sin(u)+2.*sin(2.*u), cos(u)-2.*cos(2.*u), -1.15*sin(3.*u));
}
vec3 pose(vec3 p) {
  p.yz = turn(.23 + .22*sin(.32*time) - pointer.y*.24 + travel*1.7) * p.yz;
  p.xz = turn(-.24 + .26*sin(.23*time) + pointer.x*.34 + travel*1.1) * p.xz;
  p.xy = turn(.48 + .088*time - travel*1.1) * p.xy;
  return p;
}
void main() {
  float u = tau * float(gl_InstanceID + gl_VertexID % 2) / 320.;
  float a = tau * float(gl_VertexID / 2) / 80.;
  vec3 c = curve(u);
  vec3 t = normalize(curve(u+.001)-curve(u-.001));
  vec3 b = normalize(cross(t,vec3(0,0,1)));
  vec3 n = cross(b,t);
  float twist = u*2. + .36*sin(3.*u + time*.48) + time*.14 + travel*2.;
  vec3 x = b*cos(twist)+n*sin(twist);
  vec3 y = cross(t,x);
  vec2 radius = vec2(.88,.54);
  vec2 dir = vec2(cos(a),sin(a));
  vec3 p = c + x*dir.x*radius.x + y*dir.y*radius.y;
  vec3 norm = normalize(x*dir.x/radius.x + y*dir.y/radius.y);
  float occ = 0.;
  for(int i=0; i<28; i++) {
    vec3 d = curve(tau*float(i)/28.)-p;
    float k = 1./(.4+dot(d,d));
    occ += max(0.,dot(norm,d)+.24)*k*k;
  }
  visibility = exp(-occ*.96);
  position = pose(p);
  normal = pose(norm);
  tangent = pose(t);
  rib = 48.*a/tau;
  float zoom = 1. - .024*position.z;
  vec2 xy = frame.xy + position.xy*frame.z*(1.+.41*travel)/zoom;
  bool stacked = frame.x < resolution.x*.6;
  xy += (stacked ? vec2(0.,frame.z*1.5) : vec2(frame.z*1.45,-resolution.y*.26))*travel;
  gl_Position = vec4(xy/resolution*2.-1.,-position.z*.14,1.);
}`;

const brass = common + `
in vec3 normal, position, tangent;
in float rib, visibility;
out vec4 color;
float band(float d, float w) { return exp(-d*d/(w*w)); }
void main() {
  vec3 v = normalize(vec3(0,0,42)-position);
  vec3 n = normalize(normal);
  vec3 across = normalize(cross(n,tangent));
  // Fade the grooves below pixel resolution, especially at grazing angles.
  float span = fwidth(rib);
  float detail = 1.-smoothstep(.28,.75,span);
  vec3 result = vec3(0.);
  for (int i = -1; i <= 1; i++) {
    float f = fract(rib+float(i)*span*.32)-.5;
    float gap = smoothstep(.32,.5,abs(f))*detail;
    vec3 micro = normalize(n + across * f * (.34+gap*.54)*detail);
    vec3 r = reflect(-v,micro);
    vec3 soft = reflect(-v,n);
    float fresnel = pow(max(0.,1.-abs(dot(n,v))),3.);
    float key = dot(r,normalize(vec3(.55,.83,.1)));
    float fill = dot(soft,normalize(vec3(.55,.83,.1)));
    float side = dot(r,normalize(vec3(.8,-.2,.5)));
    vec3 light = vec3(.085,.055,.036);
    light += vec3(.45,.27,.105)*smoothstep(-.4,.95,soft.y);
    light += vec3(.87,.56,.26) * (band(fill-.55,.26)*.38+band(key-.57,.14));
    light += vec3(1.,.92,.71) * (band(key-.62,.046)*1.05+band(key-.42,.013)*.7);
    light += vec3(.88,.44,.13) * (band(side+.66,.13)*.88 + band(side+.59,.024));
    light += vec3(.39,.53,.71) * (band(side-.77,.17)*.65+band(side-.82,.035));
    light += vec3(.8,.49,.17) * band(r.y+.9,.075);
    light += vec3(1.,.81,.52)*fresnel;
    light *= (1.-.88*gap)*visibility;
    light += vec3(.022,.034,.055);
    result += light;
  }
  vec3 light = result/3.;
  // Roll off the studio strips instead of clipping them to white.
  vec3 hot = max(light - .74, vec3(0));
  light = min(light,vec3(.74)) + .26 * (1.-exp(-hot*3.85));
  light += .026*(fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005837))))-.5);
  color = vec4(light,1.);
}`;

// Fine strands pass behind the knot. The points drift independently.
const field = common + `
out vec4 tint;
uniform bool dust;
float hash(float n) { return fract(sin(n*41.73)*4675.41); }
void main() {
  float id = float(gl_InstanceID);
  float x = float(gl_VertexID)/160.;
  float a = id/64.;
  float w = time*.17 + pointer.x*.3;
  float y = .36 + .16*sin(x*5.7+w*.4+a*2.) + .22*a + .09*sin(x*9.-a*3.+w);
  float fade = smoothstep(.08,.72,x)*(.47+.53*sin(a*3.14));
  tint = vec4(mix(vec3(.31,.56,.85),vec3(1.,.68,.29),a),fade*(.13+.12*pow(a,8.)));
  if(dust) {
    x = hash(id);
    y = fract(hash(id+900.)+time*(.003+.005*hash(id+420.)));
    x += .015*sin(w+id)+pointer.x*.015;
    float brightness = pow(hash(id+30.),4.);
    gl_PointSize = 1.+brightness*2.4;
    tint = vec4(1.,.78,.47,(.2+.7*brightness)*(.7+.3*sin(id+time)) * smoothstep(.18,.65,x));
  }
  if(resolution.x <= resolution.y) {
    y = .42+.54*y;
    tint.a *= .68;
  }
  gl_Position = vec4(2.*x-1.,2.*y-1.+travel*.6,.98,1.);
}`;

const ink = common + `
in vec4 tint;
uniform bool dust;
out vec4 color;
void main() {
  float alpha = tint.a;
  if(dust) alpha *= 1.-smoothstep(.12,.5,length(gl_PointCoord-.5));
  color = vec4(tint.rgb,alpha);
}`;

function link(gl: WebGL2RenderingContext, vertex: string, fragment: string) {
  const program = gl.createProgram()!;
  for (const [kind, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]] as const) {
    const shader = gl.createShader(kind)!;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    const log = gl.getProgramInfoLog(program);
    gl.deleteProgram(program);
    throw new Error(log || 'Shader link failed');
  }
  const loc = (name: string) => gl.getUniformLocation(program, name);
  return {
    use: () => gl.useProgram(program),
    time: loc('time'), pointer: loc('pointer'), travel: loc('travel'),
    frame: loc('frame'), resolution: loc('resolution'), dust: loc('dust'),
    dispose: () => gl.deleteProgram(program),
  };
}

export function sculpture(gl: WebGL2RenderingContext) {
  const metal = link(gl, tube, brass);
  const lines = link(gl, field, ink);
  gl.enable(gl.DEPTH_TEST);
  gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  return {
    resize(width: number, height: number, x: number, y: number, size: number) {
      gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
      lines.use();
      gl.uniform2f(lines.resolution, width, height);
      metal.use();
      gl.uniform2f(metal.resolution, width, height);
      gl.uniform3f(metal.frame, x, height-y, size/7.7);
    },
    draw(time: number, x: number, y: number, travel: number) {
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      for (const pass of [lines, metal]) {
        pass.use();
        gl.uniform1f(pass.time, time);
        gl.uniform2f(pass.pointer, x, y);
        gl.uniform1f(pass.travel, travel);
      }
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 162, 320);
      gl.enable(gl.BLEND);
      gl.depthMask(false);
      lines.use();
      gl.uniform1i(lines.dust, 0);
      gl.drawArraysInstanced(gl.LINE_STRIP, 0, 161, 65);
      gl.uniform1i(lines.dust, 1);
      gl.drawArraysInstanced(gl.POINTS, 0, 1, 560);
      gl.depthMask(true);
      gl.disable(gl.BLEND);
    },
    dispose() { metal.dispose(); lines.dispose(); },
  };
}
