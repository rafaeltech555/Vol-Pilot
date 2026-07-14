/**
 * Vol-Pilot popup：查 active tab 目前音量狀態，render 滑桿／百分比／fallback 警示；
 * 拖曳滑桿送出 set-volume。紅線：不得開新視窗／分頁，僅操作既有 popup DOM。
 */

import type { ContentMsg, TabAudioState } from '../core/messages'

const contentEl = document.getElementById('content') as HTMLDivElement
const emptyStateEl = document.getElementById('empty-state') as HTMLDivElement
const hostnameEl = document.getElementById('hostname') as HTMLDivElement
const percentEl = document.getElementById('percent') as HTMLDivElement
const sliderEl = document.getElementById('slider') as HTMLInputElement
const fallbackWarningEl = document.getElementById('fallback-warning') as HTMLDivElement

function showEmpty(): void {
  contentEl.classList.add('hidden')
  emptyStateEl.classList.remove('hidden')
}

function render(state: TabAudioState): void {
  if (state.mediaCount === 0) {
    showEmpty()
    return
  }
  contentEl.classList.remove('hidden')
  emptyStateEl.classList.add('hidden')
  hostnameEl.textContent = state.hostname
  percentEl.textContent = `${state.percent}%`
  sliderEl.value = String(state.percent)
  fallbackWarningEl.style.display = state.fallback ? 'block' : 'none'
}

async function getActiveTabId(): Promise<number | undefined> {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true })
  return tab?.id
}

async function init(): Promise<void> {
  const tabId = await getActiveTabId()
  if (tabId === undefined) {
    showEmpty()
    return
  }

  let state: TabAudioState | undefined
  try {
    const msg: ContentMsg = { kind: 'get-state' }
    state = (await chrome.tabs.sendMessage(tabId, msg)) as TabAudioState | undefined
  } catch {
    // content script 未注入該分頁（如 chrome:// 頁）或無回應
    showEmpty()
    return
  }
  if (!state) {
    showEmpty()
    return
  }

  render(state)

  sliderEl.addEventListener('input', () => {
    const percent = Number(sliderEl.value)
    percentEl.textContent = `${percent}%`
    const msg: ContentMsg = { kind: 'set-volume', percent }
    void chrome.tabs.sendMessage(tabId, msg)
  })
}

void init()
