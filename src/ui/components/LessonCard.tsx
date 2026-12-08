import { LESSONS } from '../../content/lessons';

export function LessonCard({ lessonId, compact }: { lessonId: string; compact?: boolean }) {
  const lesson = LESSONS[lessonId];
  if (!lesson) return null;
  return (
    <div className={`lesson${compact ? ' lesson-compact' : ''}`}>
      <h3>{lesson.title}</h3>
      <ul>
        {lesson.points.map((p, i) => (
          <li key={i}>{p}</li>
        ))}
      </ul>
      {lesson.styles && (
        <div className="styles-compare">
          <div>
            <strong>GTO</strong>
            <p>{lesson.styles.gto}</p>
          </div>
          <div>
            <strong>Exploitant</strong>
            <p>{lesson.styles.exploit}</p>
          </div>
        </div>
      )}
      <p className="source">Source : {lesson.source}</p>
    </div>
  );
}
