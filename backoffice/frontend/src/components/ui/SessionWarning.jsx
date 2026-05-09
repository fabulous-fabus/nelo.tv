export default function SessionWarning({ timeRemaining }) {
  const minutes = Math.floor(timeRemaining / 60);
  return (
    <div className="bg-accent-warning text-black px-6 py-3 text-center font-medium">
      Your session expires in {minutes} minute{minutes !== 1 ? 's' : ''}. Please save your work.
    </div>
  );
}
