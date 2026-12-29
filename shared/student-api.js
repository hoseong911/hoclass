// 학생 로그인과 본인 자료를 맡은 서버 함수(hoistory/functions/hoclass.js)를 부르는 한 곳.
// 명단, 비밀번호, 성적, 마일리지 인증은 보안 규칙이 학생에게 닫혀 있어 이 길로만 받는다.
const URL_ = 'https://asia-northeast3-ho0911seong-56638.cloudfunctions.net/hoclassStudent';

// 서버가 거절하면 code를 단 오류를, 연결이 안 되면 code 'NET'을 던진다.
export async function studentApi(action, body = {}){
  let data;
  try {
    const res = await fetch(URL_, {
      method:'POST', headers:{ 'Content-Type':'application/json' },
      body: JSON.stringify({ ...body, action }),
    });
    data = await res.json();
  } catch (e){ throw Object.assign(new Error('network'), { code:'NET' }); }
  if (!data?.ok) throw Object.assign(new Error(data?.code || 'SERVER'), { code: data?.code || 'SERVER' });
  return data;
}
