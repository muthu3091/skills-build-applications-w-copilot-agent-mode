import { Activity, Team, User, Workout } from '../models/index.js';
import mongoose from 'mongoose';

function httpError(status: number, message: string) {
  return Object.assign(new Error(message), { status });
}

function isValidObjectId(value: unknown): value is string {
  return typeof value === 'string' && mongoose.Types.ObjectId.isValid(value);
}

export async function listActivities() {
  return Activity.find().lean();
}

export async function createActivity(input: unknown) {
  if (!input || typeof input !== 'object') throw httpError(400, 'Activity payload is required');
  const { userId, teamId, type, minutes } = input as { userId?: unknown; teamId?: unknown; type?: unknown; minutes?: unknown };
  if (!isValidObjectId(userId) || !isValidObjectId(teamId)) throw httpError(400, 'Valid userId and teamId are required');
  if (typeof type !== 'string' || !type.trim()) throw httpError(400, 'Activity type is required');
  if (typeof minutes !== 'number' || !Number.isFinite(minutes) || minutes < 1) throw httpError(400, 'Minutes must be a positive number');
  const [user, team] = await Promise.all([User.findById(userId), Team.findById(teamId)]);
  if (!user || !team) throw httpError(404, 'User or team was not found');
  return Activity.create({
    user: user._id,
    team: team._id,
    type: type.trim(),
    minutes,
    points: minutes,
    occurredAt: new Date(),
  });
}

export async function listTeams() {
  return Team.find().lean();
}

export async function createTeam(input: unknown) {
  if (!input || typeof input !== 'object') throw httpError(400, 'Team payload is required');
  const { name, mascot, members } = input as { name?: unknown; mascot?: unknown; members?: unknown };
  if (typeof name !== 'string' || !name.trim()) throw httpError(400, 'Team name is required');
  if (typeof mascot !== 'string' || !mascot.trim()) throw httpError(400, 'Team mascot is required');
  const memberIds = Array.isArray(members) ? members : [];
  if (memberIds.some((id) => !isValidObjectId(id))) throw httpError(400, 'Member IDs must be valid ObjectIds');
  const existingMembers = await User.find({ _id: { $in: memberIds } }).select('_id');
  if (existingMembers.length !== memberIds.length) throw httpError(404, 'One or more team members were not found');
  const team = await Team.create({ name: name.trim(), mascot: mascot.trim(), members: existingMembers.map((member) => member._id) });
  await User.updateMany({ _id: { $in: existingMembers.map((member) => member._id) } }, { $set: { team: team._id } });
  return team;
}

export async function getLeaderboard() {
  const totals = await Activity.aggregate([
    { $group: { _id: '$team', totalPoints: { $sum: '$points' } } },
  ]);
  const teams = await Team.find({ _id: { $in: totals.map((entry) => entry._id) } }).lean();
  const byId = new Map(teams.map((team) => [team._id.toString(), team]));
  const entries = totals
    .map((entry) => ({
      teamName: byId.get(entry._id.toString())?.name ?? 'Unknown team',
      totalPoints: entry.totalPoints,
    }))
    .sort((a, b) => b.totalPoints - a.totalPoints || a.teamName.localeCompare(b.teamName))
    .map((entry, index) => ({ ...entry, rank: index + 1 }));
  return entries;
}

export async function suggestWorkouts(userEmail: string) {
  const user = await User.findOne({ email: userEmail }).lean();
  if (!user) throw httpError(404, 'User was not found');
  const recent = await Activity.find({ user: user._id }).sort({ occurredAt: -1 }).limit(1).lean();
  const recentType = recent[0]?.type?.toLowerCase();
  const focus = typeof user.fitnessGoal === 'string' && user.fitnessGoal.trim()
    ? user.fitnessGoal.trim().toLowerCase()
    : recentType;
  let workout = focus ? await Workout.findOne({ focus: { $regex: `^${focus}$`, $options: 'i' } }).lean() : null;
  if (!workout && recentType) workout = await Workout.findOne({ focus: { $regex: `^${recentType}$`, $options: 'i' } }).lean();
  if (!workout) workout = await Workout.findOne().lean();
  if (!workout) return [];
  const reason = recentType
    ? `Recommended for your ${focus} goal based on your recent ${recentType} activity.`
    : `Recommended for your ${focus} fitness goal.`;
  return [{ ...workout, reason }];
}

export { User };
