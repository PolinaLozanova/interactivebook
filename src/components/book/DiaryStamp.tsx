export function DiaryStamp({
  from,
  to,
  onDone,
}: {
  from: DOMRect;
  to: DOMRect;
  onDone: () => void;
}) {
  const dx = to.left + to.width / 2 - (from.left + from.width / 2);
  const dy = to.top + to.height / 2 - (from.top + from.height / 2);
  return (
    <span
      className="diary-stamp"
      aria-hidden="true"
      onAnimationEnd={onDone}
      style={{
        left: from.left + from.width / 2,
        top: from.top + from.height / 2,
        ["--diary-x" as string]: `${dx}px`,
        ["--diary-y" as string]: `${dy}px`,
      }}
    />
  );
}
