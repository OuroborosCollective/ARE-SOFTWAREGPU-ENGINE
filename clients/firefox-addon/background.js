"use strict";

browser.action.onClicked.addListener(() => {
  browser.tabs.create({ url: browser.runtime.getURL("renderer.html") }).catch(console.error);
});
