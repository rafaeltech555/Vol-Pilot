import { describe, expect, it, vi } from 'vitest'
import { createAdChangeHandler } from '../../src/content/ad-integration'

function makeDeps(percent = 80) {
  return {
    setAdMuted: vi.fn(),
    broadcastState: vi.fn(),
    showHud: vi.fn(),
    getPercent: vi.fn(() => percent),
  }
}

describe('createAdChangeHandler', () => {
  it('does not show HUD on initial false (normal page load), but still syncs state', () => {
    const deps = makeDeps()
    const onAdChange = createAdChangeHandler(deps)

    onAdChange(false)

    expect(deps.showHud).not.toHaveBeenCalled()
    expect(deps.setAdMuted).toHaveBeenCalledWith(false)
    expect(deps.broadcastState).toHaveBeenCalledTimes(1)
    expect(deps.broadcastState).toHaveBeenCalledWith(true) // 初始建立也標記 adStateChanged
  })

  it('shows 廣告靜音中 when the initial state is already ad-playing', () => {
    const deps = makeDeps()
    const onAdChange = createAdChangeHandler(deps)

    onAdChange(true)

    expect(deps.showHud).toHaveBeenCalledTimes(1)
    expect(deps.showHud).toHaveBeenCalledWith('廣告靜音中')
    expect(deps.setAdMuted).toHaveBeenCalledWith(true)
    expect(deps.broadcastState).toHaveBeenCalledTimes(1)
    expect(deps.broadcastState).toHaveBeenCalledWith(true) // 初始建立也標記 adStateChanged
  })

  it('shows HUD once per real flip: false → true → false', () => {
    const deps = makeDeps(120)
    const onAdChange = createAdChangeHandler(deps)

    onAdChange(false) // initial：不跳 HUD
    expect(deps.showHud).not.toHaveBeenCalled()

    onAdChange(true) // 進廣告
    expect(deps.showHud).toHaveBeenCalledTimes(1)
    expect(deps.showHud).toHaveBeenLastCalledWith('廣告靜音中')

    onAdChange(false) // 回正片：顯示恢復的音量 %
    expect(deps.showHud).toHaveBeenCalledTimes(2)
    expect(deps.showHud).toHaveBeenLastCalledWith('120%')

    expect(deps.setAdMuted).toHaveBeenNthCalledWith(1, false)
    expect(deps.setAdMuted).toHaveBeenNthCalledWith(2, true)
    expect(deps.setAdMuted).toHaveBeenNthCalledWith(3, false)
    expect(deps.broadcastState).toHaveBeenCalledTimes(3)
  })

  it('marks adStateChanged=true only on initial establishment and real flips', () => {
    const deps = makeDeps()
    const onAdChange = createAdChangeHandler(deps)

    onAdChange(false) // 初始建立
    expect(deps.broadcastState).toHaveBeenNthCalledWith(1, true)

    onAdChange(true) // 翻轉：進廣告
    expect(deps.broadcastState).toHaveBeenNthCalledWith(2, true)

    onAdChange(true) // 同值重複：不標記（不得覆蓋使用者手動解除的分頁靜音）
    expect(deps.broadcastState).toHaveBeenNthCalledWith(3, undefined)

    onAdChange(false) // 翻轉：回正片
    expect(deps.broadcastState).toHaveBeenNthCalledWith(4, true)

    onAdChange(false) // 同值重複：不標記
    expect(deps.broadcastState).toHaveBeenNthCalledWith(5, undefined)
  })

  it('reads the restored percent at flip time, not handler-creation time', () => {
    let percent = 100
    const deps = {
      setAdMuted: vi.fn(),
      broadcastState: vi.fn(),
      showHud: vi.fn(),
      getPercent: vi.fn(() => percent),
    }
    const onAdChange = createAdChangeHandler(deps)

    onAdChange(false)
    onAdChange(true)
    percent = 250 // 廣告中使用者調了音量
    onAdChange(false)

    expect(deps.showHud).toHaveBeenLastCalledWith('250%')
  })
})
