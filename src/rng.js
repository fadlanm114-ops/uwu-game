// RNG untuk server: angka acak dari crypto, bentuknya sama dengan Math.random.
export function makeRng() {
  const buf = new Uint32Array(1);
  return () => {
    crypto.getRandomValues(buf);
    return buf[0] / 4294967296;
  };
}
