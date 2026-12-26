import { useRef, useState } from 'react'
import { Link2 } from 'lucide-react'
import { Dialog } from './Common'

export function Share({ address }: { address: string }) {
  const [open, show] = useState(false)
  const [copied, copy] = useState(false)
  const [error, fail] = useState(false)
  const local = location.protocol === 'file:'
  const loopback = ['127.0.0.1', 'localhost', '[::1]'].includes(location.hostname)
  const text = local ? address : new URL(address, location.href).href
  const ref = useRef<HTMLTextAreaElement>(null)
  async function copyText() {
    try {
      await navigator.clipboard.writeText(text)
      copy(true)
    } catch {
      ref.current?.select()
      if (document.execCommand('copy')) copy(true)
      else fail(true)
    }
  }
  return (
    <>
      <button
        className="btn"
        aria-label="실험 링크"
        title="실험 링크"
        onClick={() => {
          show(true)
          copy(false)
          fail(false)
        }}
      >
        <Link2 />
      </button>
      {open && (
        <Dialog title="실험 조건 공유" close={() => show(false)}>
          <p className="muted">
            {local
              ? '같은 HTML 파일을 연 뒤 주소 끝에 아래 설정을 붙여 넣으세요. 주소에 #이 있다면 #부터 바꿔 주세요.'
              : loopback
                ? '이 주소로 같은 기기에서 실험 조건을 재현합니다. 로컬 주소는 다른 기기에서 열리지 않습니다.'
                : '아래 주소를 열면 현재 실험 조건으로 시작합니다.'}
          </p>
          <textarea
            className="share"
            ref={ref}
            readOnly
            aria-label="공유 주소"
            value={text}
            onClick={(e) => e.currentTarget.select()}
          />
          <button className="btn primary" onClick={copyText}>
            {copied ? '복사 완료' : '복사하기'}
          </button>
          {error && !copied && <p>선택된 주소를 키보드로 복사해 주세요.</p>}
        </Dialog>
      )}
    </>
  )
}
