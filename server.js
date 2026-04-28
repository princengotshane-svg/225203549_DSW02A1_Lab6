const http = require("http");
const fs = require("fs");
const path = require("path");

// The port the server will run on
const PORT = 3000;

// This checks that the name is not empty and not all numbers
function checkName(userInput) {
  if (!userInput || userInput.trim() === "") return false;
  const onlyDigits = /^\d+$/;
  return !onlyDigits.test(userInput.trim());
}

// This checks password: at least 10 characters, must have both letters and numbers
function checkPassword(userInput) {
  if (!userInput || userInput.length < 10) return false;
  // It must contain at least one letter
  const hasLetter = /[a-zA-Z]/;
  // It must contain at least one number
  const hasNumber = /[0-9]/;
  return hasLetter.test(userInput) && hasNumber.test(userInput);
}

// This checks the ID number rules
function checkID(userInput) {
  if (!userInput) return false;
  // It must reject if dots are present
  if (/\./.test(userInput)) return false;
  // It must only contain digits and dashes
  const allowedChars = /^[\d\-\s]+$/;
  if (!allowedChars.test(userInput)) return false;
  // It must strip dashes and spaces then count digits
  const digitsOnly = userInput.replace(/[\-\s]/g, "");
  // It must be exactly 12 digits
  const exactTwelve = /^\d{12}$/;
  return exactTwelve.test(digitsOnly);
}

// Turn every character in the password into a star
function hidePassword(pw) {
  return pw.replace(/./g, "*");
}

// Remove dashes and dots before displaying
function cleanID(idInput) {
  return idInput.replace(/[\-\.]/g, "");
}

// Break the POST body into key value pairs
function parseFormData(rawBody) {
  const result = {};
  const pairs = rawBody.split("&");
  pairs.forEach(function (pair) {
    const parts = pair.split("=");
    const key = decodeURIComponent(parts[0]);
    const value = decodeURIComponent(parts[1] || "").replace(/\+/g, " ");
    result[key] = value;
  });
  return result;
}

// Build the result page that gets sent back to the browser
function buildResultPage(resultText, status, displayLine) {
  // Choose heading colour based on success or failure
  const headingColour = status === "success" ? "green" : "red";
  const headingText = status === "success" ? "Successful." : "Access Denied! Invalid data.";

  return `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>Access Result</title>
  <link rel="stylesheet" href="protectaccess.css" />
</head>
<body>
  <div class="result-box">

    <!-- Level 1 heading: green for success, red for denied -->
    <h1 style="color:${headingColour};">${headingText}</h1>

    <!-- Submitted details: name, hidden password, cleaned ID -->
    <p>${displayLine}</p>

    <!-- Content read from accessresults.txt -->
    <div class="log-section">${resultText}</div>

    <!-- Link to go back to the form -->
    <a href="/">Go back to form</a>

  </div>
</body>
</html>
  `.trim();
}

const server = http.createServer(function (req, res) {

  // Show the form when the user visits the home page
  if (req.method === "GET" && req.url === "/") {
    fs.readFile(path.join(__dirname, "protectaccess.html"), "utf8", function (readError, htmlContent) {
      if (readError) {
        res.writeHead(500);
        res.end("Could not load form file.");
        return;
      }
      res.writeHead(200, { "Content-Type": "text/html" });
      res.end(htmlContent);
    });
  }

  // Serve the CSS file so both pages can use it
  else if (req.method === "GET" && req.url === "/protectaccess.css") {
    fs.readFile(path.join(__dirname, "protectaccess.css"), "utf8", function (readError, cssContent) {
      if (readError) {
        res.writeHead(500);
        res.end("Could not load CSS file.");
        return;
      }
      res.writeHead(200, { "Content-Type": "text/css" });
      res.end(cssContent);
    });
  }

  // Handle the form submission
  else if (req.method === "POST" && req.url === "/protectaccess") {
    let rawBody = "";

    req.on("data", function (chunk) {
      rawBody += chunk.toString();
    });

    req.on("end", function () {
      const formFields = parseFormData(rawBody);

      const userName = formFields["name"] || "";
      const userPassword = formFields["pw"] || "";
      const userID = formFields["IDnumber"] || "";

      // Here we run each validation check
      const nameOK = checkName(userName);
      const passwordOK = checkPassword(userPassword);
      const idOK = checkID(userID);

      // Here we decide the overall result
      const allValid = nameOK && passwordOK && idOK;
      const resultStatus = allValid ? "success" : "denied";

      // Here we prepare the display values
      const maskedPassword = hidePassword(userPassword);
      const cleanedID = cleanID(userID);

      // Here we prepare the display line: name, hidden password, cleaned ID
      const displayLine = `${userName}, ${maskedPassword}, ${cleanedID}`;

      // Here we write the result to accessresults.txt
      const logLine =
        `Result: ${allValid ? "Successful" : "Access Denied"}\n` +
        `Name: ${userName}\n` +
        `Password: ${maskedPassword}\n` +
        `ID: ${cleanedID}\n` +
        `---\n`;

      fs.writeFile(path.join(__dirname, "accessresults.txt"), logLine, function (writeError) {
        if (writeError) {
          console.log("Could not write to accessresults.txt");
        }
        
        fs.readFile(path.join(__dirname, "accessresults.txt"), "utf8", function (readError2, savedText) {
          const logContent = readError2 ? "Could not read log file." : savedText;

          const outputPage = buildResultPage(logContent, resultStatus, displayLine);

          res.writeHead(200, { "Content-Type": "text/html" });
          res.end(outputPage);
        });
      });
    });
  }

  else {
    res.writeHead(404);
    res.end("Page not found.");
  }

});

server.listen(PORT, function () {
  console.log("Server is running. Open http://localhost:" + PORT + " in your browser.");
});
