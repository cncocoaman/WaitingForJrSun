(() => {
  const button = document.querySelector('#calendar');
  const status = document.querySelector('#calendarStatus');
  const encoder = new TextEncoder();

  function escapeText(value) {
    return value.replace(/\\/g, '\\\\').replace(/\r\n|\r|\n/g, '\\n').replace(/[;,]/g, '\\$&');
  }

  function foldLine(line) {
    let folded = '';
    let bytes = 0;
    for (const character of line) {
      const size = encoder.encode(character).length;
      if (bytes + size > 75) {
        folded += '\r\n ';
        bytes = 1;
      }
      folded += character;
      bytes += size;
    }
    return folded;
  }

  button.addEventListener('click', () => {
    const currentDate = today();
    const timestamp = new Date().toISOString().replace(/[-:]|\.\d{3}/g, '');
    const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Together Baby//CN', 'CALSCALE:GREGORIAN'];
    let count = 0;

    for (const plan of PLAN) {
      const [id, title] = plan;
      const record = state.records[id];
      if (record?.done) continue;

      const enteredDate = record?.appt;
      const parsedDate = new Date(`${enteredDate}T00:00:00Z`);
      const appointment = /^\d{4}-\d{2}-\d{2}$/.test(enteredDate) &&
        Number.isFinite(+parsedDate) && parsedDate.toISOString().slice(0, 10) === enteredDate;
      const date = appointment ? enteredDate : dates(plan).date;
      if (date < currentDate) continue;

      const label = appointment ? '实际预约' : record?.booked ? '已预约 · 待补日期' : '建议安排';
      const description = appointment
        ? '按记录中填写的预约日期导出。请以医院通知为准。'
        : record?.booked
          ? '已标记预约，但未填写有效预约日期。日历暂用建议日期，请向医院核实。'
          : '此日期为建议安排。请向医院核实号源和检查准备。';
      lines.push(
        'BEGIN:VEVENT',
        `UID:baby-${id}@together.local`,
        `DTSTAMP:${timestamp}`,
        `DTSTART;VALUE=DATE:${date.replaceAll('-', '')}`,
        `DTEND;VALUE=DATE:${add(date, 1).replaceAll('-', '')}`,
        `SUMMARY:${escapeText(`${label} · 产检 · ${title}`)}`,
        `DESCRIPTION:${escapeText(description)}`
      );
      for (const days of [7, 1]) {
        lines.push('BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:产检准备提醒', `TRIGGER:-P${days}D`, 'END:VALARM');
      }
      lines.push('END:VEVENT');
      count += 1;
    }

    if (count === 0) {
      status.textContent = '今天及以后没有未完成的产检项目可导出。';
      return;
    }

    lines.push('END:VCALENDAR');
    download('产检日历.ics', `${lines.map(foldLine).join('\r\n')}\r\n`, 'text/calendar;charset=utf-8');
    status.textContent = `已导出 ${count} 项。请将文件导入手机日历并开启通知。日期变更后请更新旧事件。`;
  });
})();
