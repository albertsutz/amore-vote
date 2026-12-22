# Amore Vote

This project is to help the voting of the new coordinator of an organization called Amore Dio, a catholic organization that holds the coordinator voting every 2 years. 

For this year, the voter will use this app / webapp to cast their votes. 


The idea is pretty clear. Let's say there are going to be around 40 voters. This is a fix amount of names. So as the administrator, we can put who are going to be able to vote. 

The list of candidates are in fact these voters too. So they will be voting against each other. When a voter goes into the account, they should be able to choose their name, and then the name cannot be used anymore (no duplicate).

The idea is that we should narrow down the list of candidates to the top 3. So if we start at 40 candidates, then 10 chosen, the next round will run again with only these 10 possible names to be chosen. Then we will do it until we find only 3 or below, then they will be running for campaign (which will not be this webapp responsibility).

This spec is a very high level idea on how it will go. It will be hosted online, and it should handle around 40 - 50 concurrent users at the same time, maximum. 

The administrator (simply just a hardcoded username and password) gated by a very simple login, should be able to add and remove names from the list of users (voters and candidates list are the same).