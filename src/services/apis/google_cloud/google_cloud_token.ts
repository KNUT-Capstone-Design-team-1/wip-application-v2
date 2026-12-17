import dayjs from 'dayjs';
import utc from 'dayjs/plugin/utc';
import forge from 'node-forge';

dayjs.extend(utc);

let cachedRawPem: string | undefined;
let cachedPublicKey: forge.pki.rsa.PublicKey | null = null;

const getPublicKey = (): forge.pki.rsa.PublicKey | null => {
  const rawPem = process.env.EXPO_PUBLIC_GOOGLE_CLOUD_RSA_PUB_KEY;
  if (!rawPem) return null;

  // 동일한 공개키 환경변수라면 PEM/ASN.1 파싱 결과 객체를 재사용
  if (cachedPublicKey && cachedRawPem === rawPem) {
    return cachedPublicKey;
  }

  const rsaPubKey = rawPem.replace(/\\n/g, '\n');
  cachedPublicKey = forge.pki.publicKeyFromPem(rsaPubKey);
  cachedRawPem = rawPem;
  return cachedPublicKey;
};
/**
 * 토큰 생성
 * @returns
 */
export const getToken = () => {
  const now = dayjs.utc().format();

  try {
    const publicKey = getPublicKey();
    if (!publicKey) return '';

    const encrypted = publicKey.encrypt(now, 'RSA-OAEP', {
      md: forge.md.sha1.create(),
      mgf1: {
        md: forge.md.sha1.create(),
      },
    });

    return forge.util.encode64(encrypted);
  } catch (e) {
    const message = e instanceof Error ? e.stack || e.message : String(e);
    if (__DEV__) {
      console.error(`Failed to generate GCP token: ${message}`);
    }
    return '';
  }
};
