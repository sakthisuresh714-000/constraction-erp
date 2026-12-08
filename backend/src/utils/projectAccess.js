const User = require('../models/User');
const Project = require('../models/Project');

const ids = (list = []) => [...new Set((list || []).map(String))];

// Project side changed (Project page / Project form "team") -> keep users.assignedProjects in step.
// This is what actually gives a project-scoped user access to the project.
exports.syncTeamToUsers = async (projectId, teamIds = [], previousIds = []) => {
  const team = ids(teamIds);
  const removed = ids(previousIds).filter((id) => !team.includes(id));
  if (team.length) await User.updateMany({ _id: { $in: team } }, { $addToSet: { assignedProjects: projectId } });
  if (removed.length) await User.updateMany({ _id: { $in: removed } }, { $pull: { assignedProjects: projectId } });
};

// User side changed (Users page "Assigned projects") -> keep projects.teamMembers in step.
exports.syncUserToTeams = async (userId, assignedIds = [], previousIds = []) => {
  const assigned = ids(assignedIds);
  const removed = ids(previousIds).filter((id) => !assigned.includes(id));
  if (assigned.length) await Project.updateMany({ _id: { $in: assigned } }, { $addToSet: { teamMembers: userId } });
  if (removed.length) await Project.updateMany({ _id: { $in: removed } }, { $pull: { teamMembers: userId } });
};