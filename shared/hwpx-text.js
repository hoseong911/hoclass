/* 한글 파일(.hwpx)에서 글줄만 뽑는다. 공문을 복사해 붙여 넣은 것과 같은 모양으로(문단과 표 칸마다 한 줄)
   돌려주므로, 붙여넣기 쪽 뽑개(parseGongmun, parseSchedule)를 그대로 쓸 수 있다.
   활동지를 읽는 shared/worksheet-hwpx.js 는 표 자리와 칸 합침까지 재지만 여기는 글만 본다.

   .hwpx 는 zip 묶음이고 글은 Contents/section0.xml, section1.xml … 에 들어 있다.
     hp:p 문단   hp:tc 표의 칸   hp:t 글자   hp:lineBreak 한 문단 안의 강제 줄나눔
   XML 해석기(DOMParser)를 쓰지 않는다. 보는 태그가 넷뿐이라 훑개 하나로 충분하고,
   그래야 노드에서도 같은 함수로 시험할 수 있다(worksheet-hwpx.js 와 같은 길).
   구형 .hwp(2진 파일)는 이 길로 읽을 수 없다. 부르는 쪽에서 .hwpx 로 저장하라고 알린다. */

const JSZIP_CDN = "https://cdn.jsdelivr.net/npm/jszip@3.10.1/+esm";
let zipP = null;
const loadJSZip = () => (zipP ||= import(JSZIP_CDN).then(m => m.default || m));

const unxml = (s) => s.replace(/<[^>]*>/g, "")                 // 글자 안에 낀 표시(형광펜 따위)는 버린다
  .replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&apos;/g, "'")
  .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
  .replace(/&amp;/g, "&");                                     // &amp; 는 맨 나중에(이중 풀림을 막는다)

/* section XML 한 장 → 글줄 배열. 문단, 칸, 줄나눔은 다 줄 끝으로 본다. */
export function hwpxLines(xml) {
  const out = [];
  let cur = "";
  const push = () => { const s = cur.replace(/\s+/g, " ").trim(); if (s) out.push(s); cur = ""; };
  const re = /<hp:t(?:\s[^>]*)?>([\s\S]*?)<\/hp:t>|<\/hp:p>|<\/hp:tc>|<hp:lineBreak\b[^>]*\/?>/g;
  let m;
  while ((m = re.exec(xml))) {
    if (m[1] != null) cur += unxml(m[1]);
    else push();
  }
  push();
  return out;
}

/* 파일(File 또는 ArrayBuffer) → 글 한 덩어리. 줄마다 문단이나 표 칸 하나다. */
export async function hwpxText(file) {
  const JSZip = await loadJSZip();
  const zip = await JSZip.loadAsync(file.arrayBuffer ? await file.arrayBuffer() : file);
  const names = Object.keys(zip.files)
    .filter(n => /^Contents\/section\d+\.xml$/i.test(n))
    .sort((a, b) => Number(a.replace(/\D/g, "")) - Number(b.replace(/\D/g, "")));
  if (!names.length) throw new Error("한글 파일 안에서 글을 찾지 못했습니다. 한글에서 「다른 이름으로 저장」으로 .hwpx 로 저장한 파일인지 봐 주세요.");
  const parts = await Promise.all(names.map(n => zip.file(n).async("string")));
  return parts.flatMap(hwpxLines).join("\n");
}
