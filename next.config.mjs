/** @type {import('next').NextConfig} */
const nextConfig = {
  // Turbopack config (used by dev server in Next.js 16+)
  turbopack: {},

  // Webpack config (used for production builds)
  webpack: (config, { isServer }) => {
    config.module.rules.push({
      test: /\.onnx$/,
      type: 'asset/resource',
    });

    config.experiments = {
      ...config.experiments,
      asyncWebAssembly: true,
    };

    if (!isServer) {
      config.resolve.fallback = {
        ...config.resolve.fallback,
        fs: false,
        path: false,
        crypto: false,
      };
    }

    return config;
  },

  // COOP/COEP headers required for SharedArrayBuffer (used by WASM workers)
  async headers() {
    return [
      {
        source: '/(.*)',
        headers: [
          {
            key: 'Cross-Origin-Opener-Policy',
            value: 'same-origin',
          },
          {
            key: 'Cross-Origin-Embedder-Policy',
            value: 'credentialless',
          },
        ],
      },
    ];
  },
};

export default nextConfig;
