import next from "eslint-config-next";
const config = [
  ...next,
  { ignores: ["public/companion/**", ".next/**", "node_modules/**", "test-results/**"] },
];
export default config;
