/** What people trying the app should know before they upload anything. */
export function TestNotice() {
  return (
    <div className="text-sm text-amber-900 bg-amber-50 border border-amber-200 rounded-lg p-3 space-y-1">
      <p className="font-medium">This is a test version</p>
      <ul className="list-disc pl-5 space-y-1">
        <li>The files you upload are sent to Claude, an AI service by Anthropic, for analysis.</li>
        <li>It can miss things or get them wrong. Always check the original documents.</li>
        <li>Results are saved only in this browser. Clearing its data deletes them.</li>
      </ul>
    </div>
  )
}
