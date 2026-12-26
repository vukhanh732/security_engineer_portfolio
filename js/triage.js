// One case at a time. Without this file, every case and its reasoning is readable.
(function () {
  var cases = Array.from(document.querySelectorAll('.case[data-answer]'));
  var end = document.querySelector('.triage-end');
  var agreed = 0;
  if (!cases.length || !end) return;

  function show(section) {
    section.hidden = false;
    var heading = section.querySelector('h2');
    heading.focus({ preventScroll: true });
    section.scrollIntoView({ block: 'start' });
  }

  cases.forEach(function (section, index) {
    var reasoning = section.querySelector('.reasoning');
    var buttons = Array.from(section.querySelectorAll('.choices button'));
    var next = section.querySelector('.next-case');
    var result = section.querySelector('.result');
    section.hidden = index > 0;
    reasoning.hidden = true;
    section.querySelector('.choices').hidden = false;
    next.hidden = false;

    buttons.forEach(function (button) {
      button.addEventListener('click', function () {
        var right = button.value === section.dataset.answer;
        if (right) agreed++;
        buttons.forEach(function (item) {
          item.disabled = true;
          item.classList.toggle('is-answer', item.value === section.dataset.answer);
        });
        button.classList.add('is-picked');
        section.classList.add('answered');
        result.textContent = (right ? 'We agree. ' : 'I read this one differently. ') + result.dataset.verdict;
        reasoning.hidden = false;
        result.focus({ preventScroll: true });
        result.scrollIntoView({ block: 'center' });
      });
    });

    next.addEventListener('click', function () {
      section.hidden = true;
      if (cases[index + 1]) return show(cases[index + 1]);
      end.querySelector('.score').textContent = 'We agreed on ' + agreed + ' of ' + cases.length + ' cases.';
      show(end);
    });
  });
  end.hidden = true;
})();
