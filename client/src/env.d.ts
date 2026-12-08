/** The variables that Vite reads from the environment at build time. */
// eslint-disable-next-line @typescript-eslint/consistent-type-definitions -- a declaration merge needs an interface
interface ImportMetaEnv {
  readonly VITE_API_URL: string;
}
