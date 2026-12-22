// Both output paths use the same transfer curve. With a floating-point
// target the lens integrates radiance first, including defocus and glare.
// Stephen Hill's fit of the ACES film response. The dye layers mix before
// the curve, so bright colours drift to white instead of clipping.
export const film=`
vec3 develop(vec3 c){
  c=mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777)*max(vec3(0.),c)*1.42;
  c=(c*(c+.0245786)-.000090537)/(c*(.983729*c+.432951)+.238081);
  c=mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602)*c;
  // Print on contrasty paper: lamps and glints reach pure white, and the
  // shadows close as they do in an available-light photograph. Checked
  // against photographs of real halls, whose brightest hundredth nearly
  // always comes close to white.
  c=pow(max(c,0.),vec3(1.16))*1.375;
  return pow(clamp(c,0.,1.),vec3(.4545));
}`;
