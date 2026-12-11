// Search fabric collections
var searchInput = document.getElementById('fabric-search');
var fabricCards = document.querySelectorAll('.fabric-card');

searchInput.addEventListener('input', function() {

    var searchValue = searchInput.value.toLowerCase();

    fabricCards.forEach(function(card) {

        var cardText = card.textContent.toLowerCase();

        if (cardText.includes(searchValue)) {
            card.style.display = 'block';
        }
        else {
            card.style.display = 'none';
        }

    });

});


// Enquire buttons
var enquireButtons = document.querySelectorAll('.enquire-button');

enquireButtons.forEach(function(button) {

    button.addEventListener('click', function() {

        var fabricName = button.getAttribute('data-fabric');

        var fabricSelect = document.getElementById('fabric-interest');

        if (fabricName == 'Suiting fabrics') {
            fabricSelect.value = 'Suiting fabrics';
        }
        else if (fabricName == 'Shirting fabrics') {
            fabricSelect.value = 'Shirting fabrics';
        }
        else {
            fabricSelect.value = 'Textures and patterns';
        }

        document.getElementById('enquiry').scrollIntoView({
            behavior: 'smooth'
        });

    });

});


// Enquiry form demonstration
var enquiryForm = document.getElementById('enquiry-form');

enquiryForm.addEventListener('submit', function(event) {

    event.preventDefault();

    document.getElementById('enquiry-status').textContent =
        'Thank you! Your enquiry has been recorded for this demonstration.';

    enquiryForm.reset();

});