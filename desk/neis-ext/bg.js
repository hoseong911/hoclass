/* 툴바의 확장 단추를 누르면 그 탭의 칸을 켜거나 끈다.
   나이스가 아닌 탭에는 받을 쪽이 없어 그냥 넘긴다. */
chrome.action.onClicked.addListener((tab) => {
  chrome.tabs.sendMessage(tab.id, "nx-toggle").catch(() => {});
});
