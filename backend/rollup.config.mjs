import resolve from '@rollup/plugin-node-resolve';
import typescript from '@rollup/plugin-typescript';

export default {
  input: './src/main.ts',
  output: {
    dir: 'build',
    format: 'cjs',
  },
  plugins: [
    resolve(),
    typescript({
      target: "es5",
      module: "esnext",
      lib: ["es5", "es2015", "es2015.iterable", "es2015.promise"],
      strict: true,
      esModuleInterop: true,
      skipLibCheck: true,
      forceConsistentCasingInFileNames: true
    })
  ]
};
