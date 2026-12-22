// Where requests from the "Discuss your firm's future" form go.
//
// To send them straight to you, put the address of your form service here
// (Formspree, Basin, a Google Apps Script or your own server all work).
// It receives the answers as JSON.
//
// While this is empty, the form opens an email to EMAIL with everything filled in.
const ENDPOINT = '';
const EMAIL = 'contact@toi.company';

function sendRequest(c, page) {
  const when = page.nice(c.day) + ', ' + c.time + ' IST';
  const lines = [
    ['Name', c.name], ['Role', c.role], ['Email', c.email], ['Phone', c.phone],
    ['Firm', c.firm], ['City', c.city], ['People', c.size], ['Work', c.does.join(', ')],
    ['To discuss', c.mind.join(', ')], ['Before we talk', c.more], ['Preferred time', when],
  ].filter(([, v]) => v);
  const byEmail = () => {
    page.setState({ mail: true });
    location.href = 'mailto:' + EMAIL + '?subject=' + encodeURIComponent('Call request: ' + c.firm)
      + '&body=' + encodeURIComponent(lines.map(([k, v]) => k + ': ' + v).join('\n'));
  };
  if (!ENDPOINT) return byEmail();
  fetch(ENDPOINT, { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify(Object.fromEntries(lines)) })
    .then((r) => { if (!r.ok) throw new Error(r.status); })
    .catch(byEmail);
}
