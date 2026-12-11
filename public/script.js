// Get the buttons and forms
var customerBtn = document.getElementById('customer-btn');
var ownerBtn = document.getElementById('owner-btn');

var customerForm = document.getElementById('customer-form');
var ownerForm = document.getElementById('owner-form');

var heading = document.getElementById('login-heading');
var description = document.getElementById('login-description');


// Customer portal
customerBtn.addEventListener('click', function() {

    customerForm.hidden = false;
    ownerForm.hidden = true;

    customerBtn.classList.add('active');
    ownerBtn.classList.remove('active');

    heading.textContent = 'Welcome back.';
    description.textContent =
        'Sign in to continue to your customer account.';

});


// Owner portal
ownerBtn.addEventListener('click', function() {

    ownerForm.hidden = false;
    customerForm.hidden = true;

    ownerBtn.classList.add('active');
    customerBtn.classList.remove('active');

    heading.textContent = 'Welcome back.';
    description.textContent =
        'Sign in to manage your shop.';

});


// Show and hide passwords
var passwordButtons = document.querySelectorAll('.show-password');

passwordButtons.forEach(function(button) {

    button.addEventListener('click', function() {

        var inputId = button.getAttribute('data-target');
        var input = document.getElementById(inputId);

        if (input.type == 'password') {
            input.type = 'text';
            button.textContent = 'Hide';
        }
        else {
            input.type = 'password';
            button.textContent = 'Show';
        }

    });

});


// Customer login
customerForm.addEventListener('submit', function(event) {

    event.preventDefault();

    var username = document.getElementById('customer-username').value;
    var password = document.getElementById('customer-password').value;

    if (username.trim() == '' || password == '') {
        alert('Please enter your login details.');
        return;
    }

    window.location.href = 'customer-home.html';

});


// Owner login demonstration
ownerForm.addEventListener('submit', function(event) {

    event.preventDefault();

    alert('Shop Owner Dashboard is coming soon!');

});