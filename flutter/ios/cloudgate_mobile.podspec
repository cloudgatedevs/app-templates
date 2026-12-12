Pod::Spec.new do |s|
  s.name             = 'cloudgate_mobile'
  s.version          = '0.2.0'
  s.summary          = 'Account-scoped local reminders for Cloudgate mobile apps.'
  s.homepage         = 'https://cloudgate.dev'
  s.license          = { :type => 'Proprietary' }
  s.author           = 'Cloudgate'
  s.source           = { :path => '.' }
  s.source_files     = 'cloudgate_mobile/Sources/cloudgate_mobile/**/*.swift'
  s.dependency 'Flutter'
  s.frameworks = 'CryptoKit', 'UserNotifications'
  s.platform = :ios, '15.0'
  s.pod_target_xcconfig = { 'DEFINES_MODULE' => 'YES', 'EXCLUDED_ARCHS[sdk=iphonesimulator*]' => 'i386' }
  s.swift_version = '5.0'
end
