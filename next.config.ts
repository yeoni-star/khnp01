import type { NextConfig } from "next";

const PDF_FONTS = [
  "./node_modules/@expo-google-fonts/nanum-gothic/400Regular/*.ttf",
  "./node_modules/@expo-google-fonts/nanum-gothic/700Bold/*.ttf",
];

const nextConfig: NextConfig = {
  // tesseract.js는 Node 워커를 자식 프로세스로 스폰하기 위해 실제 파일 경로를 사용하는데,
  // Next.js가 이 패키지를 번들링하면 그 경로가 깨진다. 번들링에서 제외하고 node_modules에서
  // 그대로 require하도록 해서 워커 스크립트 경로가 올바르게 유지되게 한다.
  // pdfkit도 자체 데이터 파일을 경로로 읽으므로 번들링하지 않는다.
  serverExternalPackages: ["tesseract.js", "pdfkit"],
  // 거래명세표 PDF에 쓰는 한글 글꼴을 배포 함수에 포함시킨다(src/lib/pdf/build-slips-pdf.ts).
  outputFileTracingIncludes: {
    "/api/slips/export": PDF_FONTS,
    "/api/shared-download": PDF_FONTS,
  },
};

export default nextConfig;
