import { usePopupStore } from '../store/usePopupStore';

export function IncognitoNotice() {
  const info = usePopupStore((s) => s.incognitoInfo);
  if (!info || info.allowed || info.incognitoWindowCount === 0) return null;

  return (
    <div className="mx-3 mb-2 rounded-lg bg-slate-800 px-3 py-2 text-xs text-slate-300">
      {info.incognitoWindowCount} incognito window{info.incognitoWindowCount > 1 ? 's are' : ' is'} open but not
      visible here.{' '}
      <button
        type="button"
        onClick={() => chrome.tabs.create({ url: `chrome://extensions/?id=${chrome.runtime.id}` })}
        className="text-amber-400 hover:underline"
      >
        Allow in Incognito
      </button>
    </div>
  );
}
