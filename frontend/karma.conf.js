// Karma configuration file, see link for more information
// https://karma-runner.github.io/1.0/config/configuration-file.html

module.exports = function (config) {
  config.set({
    basePath: '',
    frameworks: ['jasmine', '@angular-devkit/build-angular'],  // Added Angular integration
    plugins: [
      require('karma-jasmine'),
      require('karma-chrome-launcher'),
      require('karma-jasmine-html-reporter'),
      require('karma-coverage'),
      require('@angular-devkit/build-angular/plugins/karma')   // Important for Angular CLI
    ],
    client: {
      jasmine: {
        // you can add configuration options for Jasmine here
        // the possible options are listed at https://jasmine.github.io/api/edge/Configuration.html
        // for example, you can disable the random execution with `random: false`
        // or set a specific seed with `seed: 4321`
      },
      clearContext: false // keeps Jasmine results visible in browser (optional, but useful)
    },
    jasmineHtmlReporter: {
      suppressAll: true // removes the duplicated traces
    },
    coverageReporter: {
      dir: require('path').join(__dirname, './coverage/frontend'),
      subdir: '.',
      reporters: [
        { type: 'html' },
        { type: 'text-summary' }
      ]
    },
    reporters: ['progress', 'kjhtml'],

    // Custom launcher for Docker/headless/CI
    customLaunchers: {
      ChromeHeadlessNoSandbox: {
        base: 'ChromeHeadless',
        flags: [
          '--no-sandbox',                    // Required to avoid zygote/namespace errors in Docker
          '--disable-gpu',                   // Often needed in headless/container envs
          '--disable-dev-shm-usage',         // Uses /tmp instead of limited /dev/shm
          '--disable-software-rasterizer',   // Helps with rendering stability
          '--headless',                      // Explicit (though ChromeHeadless implies it)
          '--remote-debugging-port=9222',    // Optional: useful for debugging issues
          '--window-size=1920,1080'          // Optional: consistent viewport size
        ]
      }
    },

    browsers: ['ChromeHeadlessNoSandbox'],   // Use the custom one by default

    restartOnFileChange: true,

    // Good defaults for CI/Docker (override via CLI if you want interactive mode)
    singleRun: true,
    autoWatch: false
  });
};
