import { useEffect, useState } from 'react';
import type { RecordModel } from 'pocketbase';
import pb from '@/lib/pocketbase-client';

export type CourseRecord = RecordModel & {
	id: string;
	title: string;
	slug: string;
	summary: string;
	description: string;
	cover: string;
	status: string;
	expand?: {
		teacher?: { title?: string; specialty?: string; user?: { name?: string } };
		category?: { name?: string };
	};
};

export type EnrollmentRecord = RecordModel & {
	id: string;
	course: string;
	status: string;
	enrolled_at: string;
	created: string;
	updated: string;
	expand?: { course?: CourseRecord };
};

export type CourseProgressRecord = RecordModel & {
	id: string;
	course: string;
	percent: number;
	completed_count: number;
	total_lessons: number;
	last_lesson: string;
	last_activity: string;
	status: string;
	expand?: {
		course?: CourseRecord;
		last_lesson?: { id: string; title: string; module: string };
	};
};

export type ContinueLearning = {
	course: CourseRecord;
	lessonId: string;
	lessonTitle: string;
	percent: number;
	lastActivity: string;
};

type StudentData = {
	enrollments: EnrollmentRecord[];
	progress: Record<string, CourseProgressRecord>;
	continueLearning: ContinueLearning | null;
	loading: boolean;
	error: string;
	reload: () => void;
};

/**
 * Loads the signed-in student's enrollments (expanded with course + teacher),
 * per-course progress cache, and the most recent "continue learning" pointer
 * (the last lesson visited across all courses). All reads are scoped by the
 * collection access rules to the current user.
 */
export function useStudentData(user: RecordModel): StudentData {
	const [enrollments, setEnrollments] = useState<EnrollmentRecord[]>([]);
	const [progress, setProgress] = useState<Record<string, CourseProgressRecord>>({});
	const [continueLearning, setContinueLearning] = useState<ContinueLearning | null>(null);
	const [loading, setLoading] = useState(true);
	const [error, setError] = useState('');
	const [nonce, setNonce] = useState(0);

	useEffect(() => {
		let active = true;
		setLoading(true);
		setError('');
		(async () => {
			try {
				const [enrolls, prog, recent] = await Promise.all([
					pb.collection('aira_enrollments').getFullList({
						filter: pb.filter('student = {:sid}', { sid: user.id }),
						expand: 'course,course.teacher,course.category',
						sort: '-created',
					}),
					pb.collection('aira_course_progress').getFullList({
						filter: pb.filter('student = {:sid}', { sid: user.id }),
						expand: 'course,last_lesson',
					}),
					pb.collection('aira_course_progress').getFirstListItem<CourseProgressRecord>(
						pb.filter('student = {:sid} && last_lesson != ""', { sid: user.id }),
						{ expand: 'course,last_lesson,course.teacher', sort: '-last_activity' },
					).catch(() => null),
				]);
				if (!active) return;
				setEnrollments(enrolls as EnrollmentRecord[]);
				const map: Record<string, CourseProgressRecord> = {};
				for (const p of prog) map[p.course] = p as CourseProgressRecord;
				setProgress(map);
				if (recent && recent.expand?.course && recent.expand?.last_lesson) {
					setContinueLearning({
						course: recent.expand.course,
						lessonId: recent.expand.last_lesson.id,
						lessonTitle: recent.expand.last_lesson.title,
						percent: recent.percent ?? 0,
						lastActivity: recent.last_activity ?? '',
					});
				} else {
					setContinueLearning(null);
				}
			} catch {
				if (active) setError('No pudimos cargar tu información académica. Vuelve a intentarlo en unos momentos.');
			} finally {
				if (active) setLoading(false);
			}
		})();
		return () => { active = false; };
	}, [user.id, nonce]);

	return {
		enrollments,
		progress,
		continueLearning,
		loading,
		error,
		reload: () => setNonce(n => n + 1),
	};
}

/** Resolves a course cover image URL, or empty string when there is no cover. */
export function courseCover(course: CourseRecord): string {
	return course.cover ? pb.files.getURL(course, course.cover) : '';
}

/** Resolves a teacher display name from an expanded course. */
export function teacherName(course: CourseRecord): string {
	const t = course.expand?.teacher;
	return t?.title || t?.user?.name || 'FRANCISCOMAYR';
}
