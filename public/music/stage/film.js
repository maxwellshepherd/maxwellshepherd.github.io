// Both output paths use the same transfer curve. With a floating-point
// target the lens integrates radiance first, including defocus and glare.
export const film=`
vec3 develop(vec3 c){
  c=max(vec3(0.),c);
  // A short toe, a long shoulder and a little highlight desaturation.
  float high=max(c.r,max(c.g,c.b));
  c=mix(c,vec3(high),.13*smoothstep(1.8,12.,high));
  vec3 x=c*(1.11*c+.098)/(c*(c+.665)+.089);
  return sqrt(clamp(x,0.,1.));
}`;
