import axios from 'axios';

const backendUrl = import.meta.env.VITE_BACKEND_URL || 'http://localhost:3000';

const axiosInstance = axios.create({
  baseURL: backendUrl,
  timeout: 10000, // 10초 이상 응답이 없으면 타임아웃 처리
  headers: {
    'Content-Type': 'application/json',
  },
});

// 응답 인터셉터 설정: 모든 응답 및 에러를 통과시키기 전 가공
axiosInstance.interceptors.response.use(
  (response) => response,
  (error) => {
    // 1. 요청 시간 초과 (Timeout) 처리
    if (error.code === 'ECONNABORTED') {
      return Promise.reject(
        new Error('요청 시간이 초과되었습니다. 백엔드 서버 응답이 지연되고 있습니다.')
      );
    }

    // 2. 서버로부터 응답이 없는 경우 (네트워크 연결 끊김, 서버 다운, CORS 오류)
    if (!error.response) {
      if (!navigator.onLine) {
        return Promise.reject(
          new Error('인터넷 연결이 끊어졌습니다. 네트워크 상태를 확인해주세요.')
        );
      }
      return Promise.reject(
        new Error('백엔드 서버와 연결할 수 없습니다. 서버가 실행 중인지 확인해주세요.')
      );
    }

    // 3. HTTP 상태 코드별 에러 메시지 세분화
    const status = error.response.status;
    let customErrorMessage = '요청 처리 중 오류가 발생했습니다.';

    if (status === 400) {
      customErrorMessage = '잘못된 요청입니다. 입력값을 확인해주세요. (400)';
    } else if (status === 401) {
      customErrorMessage = '인증 권한이 없습니다. (401)';
    } else if (status === 403) {
      customErrorMessage = '접근이 거부되었습니다. (403)';
    } else if (status === 404) {
      customErrorMessage = '요청한 API 경로를 찾을 수 없습니다. (404)';
    } else if (status === 500) {
      customErrorMessage = '백엔드 서버 내부 오류가 발생했습니다. (500)';
    } else if (status === 502 || status === 503 || status === 504) {
      customErrorMessage = '서버가 일시적으로 응답할 수 없습니다. (Service Unavailable)';
    }

    return Promise.reject(new Error(customErrorMessage));
  }
);

export default axiosInstance;