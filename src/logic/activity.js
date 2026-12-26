// Activity items are stored as type + params and turned into sentences here (no free text to spoof).
export function memberName(members, uid) {
  return members?.[uid]?.name || 'Former member';
}

export function fmtMoney(amount, currency = 'KES') {
  try {
    return new Intl.NumberFormat('en-KE', { style: 'currency', currency, maximumFractionDigits: 0 }).format(amount);
  } catch {
    return `${currency} ${Math.round(amount).toLocaleString('en-KE')}`;
  }
}

export function activityText(item, members) {
  const who = memberName(members, item.uid);
  switch (item.type) {
    case 'step_done': return `${who} ticked ${item.title}`;
    case 'step_undone': return `${who} unticked ${item.title}`;
    case 'step_added': return `${who} added a step to ${item.goalTitle || 'a goal'}`;
    case 'money_added': return item.amount >= 0
      ? `${who} added ${fmtMoney(item.amount, item.currency)} to ${item.goalTitle}`
      : `${who} corrected ${item.goalTitle} by ${fmtMoney(item.amount, item.currency)}`;
    case 'shared_created': return `${who} created ${item.title}`;
    case 'shared_done': return `${who} marked ${item.title} done`;
    case 'member_joined': return `${who} joined the family`;
    case 'member_left': return `${who} left the family`;
    default: return `${who} made a change`;
  }
}
