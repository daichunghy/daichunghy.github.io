/* opens the visitor's email app with the request filled in */
document.getElementById('brief').addEventListener('submit', e => {
  e.preventDefault();
  const type = e.target.querySelector('[name=type]:checked').value;
  const text = document.getElementById('about').value.trim();
  location.href = `mailto:daichunghy@gmail.com?subject=${encodeURIComponent(type + ' enquiry')}&body=${encodeURIComponent(text)}`;
});
