chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.create({
    id: "omni",
    title: "Transform selection in OMNI",
    contexts: ["selection"],
  });
});
chrome.contextMenus.onClicked.addListener((info) => {
  if (info.menuItemId === "omni") chrome.action.openPopup();
});
