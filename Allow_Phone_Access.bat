@echo off
echo Allowing TCP Port 4000 in Windows Firewall for Shiva Dairy Asalatganj...
netsh advfirewall firewall add rule name="ShivaDairy4000" dir=in action=allow protocol=TCP localport=4000
echo Done! Ab aap apne Android ya iPhone me http://10.69.149.34:4000 khol sakte hain.
pause
